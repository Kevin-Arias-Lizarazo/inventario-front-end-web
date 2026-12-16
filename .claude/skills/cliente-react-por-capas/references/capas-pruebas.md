# Capas del cliente y recetas de prueba

Fuentes de este documento: `../../../../../docs/inventario-front-end-web/reglas.md` (secciones «Estructura», «Convenciones», «Contratos de API que consume el cliente») y el código citado.

## Mapa de capas

| Capa | Archivo | Responsabilidad | Prohibido |
| --- | --- | --- | --- |
| Entrada | `frontend/src/main.jsx` | Monta la aplicación. | Lógica de negocio. |
| Rutas y pantallas sin sesión | `frontend/src/App.jsx` | Rutas, `React.lazy`, estados "Cargando…", "Sin conexión con el servidor" e `Instalacion`. | Llamadas HTTP directas. |
| Pantallas | `frontend/src/pages/` (subcarpetas `compras/`, `escaneo/`) | Estado de la vista y formularios. | `fetch` propio, `Intl` propio, filtros en memoria, acceso a tokens. |
| Componentes | `frontend/src/components/` | `Layout`, `SeccionTabs`, `Modal`, diálogos, iconos, entradas reutilizables. | Depender de una pantalla concreta. |
| Navegación | `frontend/src/secciones.js` | Grupos del menú (`GRUPOS`), grupo solo-ADMIN (`GRUPO_ADMIN`), pestañas y `itemDeRuta`. | Duplicar rutas escritas a mano en `Layout.jsx`. |
| Sesión | `frontend/src/auth/` (`token.js`, `auth-contexto.js`, `AuthContext.jsx`) | Token de acceso y CSRF en memoria; eventos `auth:cerrada` y `auth:renovada`. | Persistir tokens en el navegador. |
| Cliente HTTP | `frontend/src/api.js` | `peticion`, `get`/`post`/`patch`/`put`/`del`, `descargar`, `getConFrescura` y ayudantes de dominio. | Que un componente repita cabeceras, CSRF o renovación. |
| Instalación | `frontend/src/instalacion-api.js` | Único helper separado del cliente HTTP. | Añadir más excepciones sin justificarlas. |
| Listados y hooks | `frontend/src/hooks.js` | `useLista`, `useListaPaginada`, `useDebounce`. | Filtrar u ordenar en memoria. |
| Formato | `frontend/src/formato.js` | `fmtMoneda`, `centavosAPesosTexto`, `pesosACentavos`, `fmtNumero`, `fmtFecha`, `fmtFechaHora`. | Formatear dinero o cantidades en la página. |
| Tiempo real | `frontend/src/sse-conexion.js`, `frontend/src/eventos.jsx`, `frontend/src/eventos-contexto.js` | Stream único, reintentos e invalidación de vistas por recurso. | Abrir `EventSource` en una pantalla. |
| Reportes | `frontend/src/reportes/pdf.js` (motor puro) y `frontend/src/pages/Reportes.jsx` (carga de `pdfmake`) | Definiciones de documento sin DOM; `pdfmake` entra con `import()` dinámico. | Importar `pdfmake` de forma estática. |

## Reglas verificadas en código

- Excepciones al cliente HTTP central: `src/instalacion-api.js` y la petición inicial a `/api/auth/csrf` en `src/auth/AuthContext.jsx` (`reglas.md`, «Convenciones»).
- Rutas sin CSRF declaradas en `src/api.js`: `RUTAS_SIN_CSRF` (`/api/auth/login`, `/api/auth/cambiar-contrasena-usuario`, `/api/instalacion/completar`). Una ruta de escritura nueva no se agrega a esa lista sin decisión explícita.
- `localStorage` solo guarda estado de interfaz sin secretos: grupos plegados del menú (`src/components/Layout.jsx`) y el buffer del lector (`src/pages/escaneo/useBufferLotes.js`).
- Tamaños de página ofrecidos por `useListaPaginada`: 15, 30, 50 y 100 (`TAMANOS` en `src/hooks.js`), siempre por debajo del máximo de 100 del contrato.
- Los detalles por URL (`/empleados/:id`, `/inventario/herramientas/:id`, `/proyectos/:id`) deben conservar la ruta al recargar o al volver del login.
- Descargas con `descargar()` de `src/api.js`; nunca `<a href>` hacia `/api`.

## Carga diferida (patrón de dependencia pesada)

Dos niveles distintos, ambos verificados en el código:

1. Pantalla completa: `const Nube = lazy(() => import('./pages/Nube'))` en `src/App.jsx`, envuelta por `conCarga` con `Suspense` y `fallback={<Cargando />}`. Aplica a `Instalacion`, `Usuarios`, `CatalogosAdmin`, `Auditoria`, `Mantenimiento`, `Reportes` y `Nube`.
2. Librería dentro de una pantalla: `cargarPdfMake()` en `src/pages/Reportes.jsx` guarda la promesa en `pdfMakePromesa`, importa `pdfmake/build/pdfmake` y `pdfmake/build/vfs_fonts` en paralelo y limpia la caché en el `catch` para permitir un reintento.

Regla derivada: si la librería no se usa en la primera pintura, entrar por `import()` dentro de una función y probar el motor puro por separado (como `frontend/test/reportes-pdf.test.js`).

## Receta de prueba estructural (sin DOM)

Aserciones sobre el texto del componente, como `frontend/test/snapshot-contratos.test.js` y `frontend/test/nube.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fuente = readFileSync(new URL('../src/pages/MiPantalla.jsx', import.meta.url), 'utf8');

test('MiPantalla usa api.js y no abre un fetch propio', () => {
  assert.match(fuente, /import \{[^}]*\} from '\.\.\/api';/);
  assert.doesNotMatch(fuente, /\bfetch\s*\(/);
  assert.doesNotMatch(fuente, /XMLHttpRequest/);
  assert.doesNotMatch(fuente, /auth\/token/);
});
```

Usar prueba estructural para: importaciones permitidas, ausencia de `fetch`/`XMLHttpRequest`, uso de `useListaPaginada` y `useDebounce`, ausencia de `.filter(` en listados, nombres de ayudantes de `api.js` y textos exactos de la interfaz.

## Receta de prueba de comportamiento (ayudante)

Con `fetch` simulado, como `frontend/test/api.test.js`: cola de respuestas `Response`, registro de llamadas y `globalThis.window` sustituido para capturar eventos. Aplica a los ayudantes nuevos de `src/api.js`, `src/formato.js`, `src/secciones.js` y motores puros.

## Checklist antes de cerrar el cambio

- [ ] La ruta está en `App.jsx` y la entrada del menú o pestaña en `secciones.js` cuando corresponde.
- [ ] Ninguna página nueva llama a `fetch`, `XMLHttpRequest` ni lee `auth/token`.
- [ ] El listado pagina, busca y ordena en el servidor con `useListaPaginada` y debounce.
- [ ] El dinero y las cantidades salen de `formato.js`; no hay `Intl` local.
- [ ] Los errores muestran `ErrorApi.message` sin reinterpretar códigos.
- [ ] Hay prueba en `frontend/test/` de toda lógica nueva comprobable sin navegador.
- [ ] `docs/inventario-front-end-web/reglas.md` y el documento afectado se actualizan si cambian rutas, pantallas, comandos o variables.
