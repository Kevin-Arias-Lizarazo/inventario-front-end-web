---
name: cliente-react-por-capas
description: "Trigger: nueva pantalla, componente, hook, ruta, menú, api.js, listado paginado. Cambia el cliente React/Vite por capas con api.js central y prueba en frontend/test/."
license: Apache-2.0
metadata:
  author: "camilo"
  version: "1.0"
---

## Activation Contract

Cargar cuando se cree o modifique una pantalla, ruta, componente, hook o petición HTTP en `frontend/` del cliente React + Vite. La API bajo `/api` y `/archivos` pertenece a `api-inventario`: un cambio de contrato se coordina antes de tocar el cliente. Para iteraciones de seguridad o usabilidad, cargar `iterar-seguridad-usabilidad`.

## Hard Rules

- Rutas en `frontend/src/App.jsx`, pantallas en `src/pages/`, componentes compartidos en `src/components/`, menú y pestañas en `src/secciones.js`. Una pantalla nueva toca esas capas, no solo el archivo de la página.
- `src/api.js` es el único cliente HTTP (cabeceras de autorización y CSRF, renovación ante 401, errores en español). Excepciones declaradas: `src/instalacion-api.js` y la petición a `/api/auth/csrf` de `src/auth/AuthContext.jsx`. Prohibido `fetch` nuevo en componentes o repetir cabeceras.
- Token de acceso y token CSRF solo en memoria (`src/auth/token.js`). `localStorage` guarda únicamente estado de interfaz sin secretos (grupos plegados del menú, buffer del lector).
- Listados con `useListaPaginada` (`src/hooks.js`) y filtros, búsqueda y orden en el servidor con debounce; prohibido filtrar en memoria. Contrato `{contenido,pagina,tamano,total,totalPaginas}`, `tamano` ≤ 100.
- Dinero en centavos enteros formateado con `src/formato.js` (`fmtMoneda`, `pesosACentavos`, `centavosAPesosTexto`); cantidades en milésimas con `fmtNumero`. Sin `Intl` propios en las páginas.
- Actualizaciones en vivo: `useLista` y `useListaPaginada` recargan solas al recibir eventos; no abrir streams propios en componentes.
- Pantallas solo-ADMIN o poco usadas con `React.lazy` y `conCarga` en `App.jsx`; librería pesada con `import()` dinámico en una promesa memoizada que se reinicia si falla.
- Los errores se muestran con el texto de `ErrorApi.message`, sin reinterpretar el código HTTP.
- Toda lógica nueva comprobable sin navegador lleva prueba en `frontend/test/`.
- Sin dependencias nuevas sin consultar. Código legible antes que comentarios; textos visibles en español neutro. `restart: "no"` en todo `docker-compose*.yml`; el arranque es manual.

## Decision Gates

| Necesidad | Dónde | Verificación en `frontend/test/` |
| --- | --- | --- |
| Pantalla y ruta nuevas | `src/App.jsx` + `src/pages/<Pantalla>.jsx` + grupo en `src/secciones.js` | Estructural: lectura de las fuentes |
| Entrada visible para ADMIN y SUPERVISOR | `GRUPOS` de `src/secciones.js`, nunca `GRUPO_ADMIN` | Estructural tipo `nube.test.js` |
| Componente reutilizable | `src/components/` | Ayudante puro si tiene lógica |
| Petición nueva a la API | Ayudante exportado en `src/api.js` | Comportamiento con `fetch` simulado |
| Listado paginado | `useListaPaginada` contra `/paginado` | Estructural: usa el hook y no filtra en memoria |
| Dependencia pesada o pantalla solo-ADMIN | `React.lazy` o `import()` dinámico | Motor puro en `frontend/test/` |
| Texto de error, dinero o cantidad | `src/api.js` o `src/formato.js`, no la página | Ayudante puro |

## Execution Steps

1. Leer `../../../../docs/inventario-front-end-web/reglas.md`, `references/capas-pruebas.md` y revisar `git status` para no pisar trabajo existente.
2. Elegir la capa con la tabla de decisión antes de escribir código; si el requisito pide un contrato nuevo de `/api`, detenerse y coordinarlo.
3. Implementar el cambio mínimo en las capas elegidas, reutilizando los ayudantes existentes de `api.js`, `formato.js` y `hooks.js`.
4. Añadir la prueba correspondiente en `frontend/test/` (ayudante o estructural) y actualizar la documentación del paraguas si cambian rutas o variables.
5. Verificar desde `frontend/` con `npm run lint`, `npm test` y `npm run build`, solo con autorización explícita para ejecutar.
6. Reportar los cambios por capa y la prueba añadida.

## Output Contract

Responder en español neutro y breve:

- Capas tocadas y archivos: ruta, página, componente, `secciones.js`, `api.js`, `hooks.js`, `formato.js`.
- Prueba añadida en `frontend/test/` y qué regla cubre.
- Comandos ejecutados y su resultado; si no hubo autorización, indicarlo.
- Contrato de `/api` o `/archivos` afectado: no, o cuál con la coordinación pendiente.

## References

- `references/capas-pruebas.md` — mapa de capas, excepciones vigentes y recetas de prueba.
- `../../../../docs/inventario-front-end-web/reglas.md` — reglas del cliente (autoridad).
- `../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md` — entorno, comandos y pruebas.
- `../../../../docs/inventario-front-end-web/cliente-sesion.md` — errores visibles y renovación de sesión.
- `../../../../docs/inventario-front-end-web/sse-cliente.md` — ciclo de vida de las actualizaciones en vivo.
