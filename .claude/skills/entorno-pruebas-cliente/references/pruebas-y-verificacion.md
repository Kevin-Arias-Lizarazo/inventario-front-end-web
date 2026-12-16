# Pruebas y verificación del cliente

Fuentes: `../../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md`, `../../../../../docs/inventario-front-end-web/sse-cliente.md`, `frontend/package.json`, `frontend/.oxlintrc.json`, `frontend/vite.config.js` y la carpeta `frontend/test/`.

## Comandos verificados

Desde `frontend/` con Node 22:

```bash
npm ci          # una vez, con package-lock.json
npm run dev     # vite, puerto 5173, con proxy /api y /archivos
npm run lint    # oxlint
npm test        # node --test "test/*.test.js"
npm run build   # vite build -> dist/ (vacia el directorio antes)
npm run preview # sirve dist/ sin proxy
```

Desde la raíz del repositorio del cliente (Docker, arranque manual):

```bash
docker compose up --build -d
docker compose down
```

## Catálogo de pruebas actuales (`frontend/test/`)

| Archivo | Tipo | Qué cubre |
| --- | --- | --- |
| `api.test.js` | Comportamiento con `fetch` simulado | Cliente HTTP central: mensajes en español, 502 sin JSON, 500 con `requestId`, 4xx con `{mensaje}`, renovación silenciosa ante 401, fallo de red al renovar, CSRF perezoso y ayudantes del modo nube. |
| `instalacion.test.js` | Comportamiento con `fetch` inyectado | `X-Install-Token`, rechazo local de tokens que no viajan en cabecera, 403 y fallo de red. |
| `sse-conexion.test.js` | Comportamiento con `EventSource` falso y temporizadores inyectados | Apertura única, reenvío de mensajes, esperas 2/5/15/30/60 s, un solo reintento pendiente, cierre al terminar la sesión. |
| `nube.test.js` | Estructural sobre `src/secciones.js` | `/nube` vive en `GRUPOS`, fuera de `GRUPO_ADMIN`, y `itemActivo`/`itemDeRuta` lo resuelven bien. |
| `reportes-pdf.test.js` | Motor puro | Documentos PDF del modo nube, importes en centavos, fechas de réplica y nombre de archivo, sin importar `pdfmake`. |
| `snapshot-contratos.test.js` | Estructural sobre `src/pages/Contratos.jsx` | Uso de `api.js` sin `fetch` propio, paginación y orden en servidor, centavos, y que el desglose es el snapshot del API. |

La tabla de `desarrollo-y-pruebas.md` enumera cinco archivos; la carpeta contiene además `snapshot-contratos.test.js`. Cualquier cifra de «N/N» es un registro histórico: repetir `npm test` antes de citarla.

## Recetas

### Ayudante con dependencias inyectadas (preferida)

`src/sse-conexion.js` expone `crearConexionSse({ crearFuente, programar, cancelar, alMensaje, alReconectar })`. Así la prueba no toca `EventSource` ni temporizadores reales:

```js
const conexion = crearConexionSse({
  crearFuente: (url) => { /* fuente falsa con onopen/onmessage/onerror/close */ },
  programar: (fn, ms) => { /* guarda el temporizador y devuelve su handle */ },
  cancelar: (t) => { /* marca cancelado */ },
  alMensaje: () => {},
  alReconectar: () => {},
});
```

Si el módulo nuevo admite inyección, usarla en vez de sustituir globales.

### Ayudante con `fetch` simulado

Patrón de `api.test.js`: cola de respuestas (`Response` o funciones que lanzan), registro de llamadas, `beforeEach` que reinicia el estado y `globalThis.window` sustituido para capturar `CustomEvent`. Útil para los ayudantes de `src/api.js`.

### Prueba estructural

Lectura de la fuente con `readFileSync(new URL('../src/...', import.meta.url), 'utf8')` y aserciones de texto. Se usa cuando el comportamiento real vive en JSX o en el DOM, que las pruebas de Node no ejecutan.

### Regla de la prueba primero

Toda lógica nueva comprobable sin navegador debe añadir su prueba en `frontend/test/` (`reglas.md`, «Convenciones»). Escribir primero la prueba que falla por la razón esperada y después implementar.

## Comprobación manual en navegador

`npm test`, `npm run lint` y `npm run build` no necesitan la API en vivo. Requieren navegación real, `npm run dev` y una API accesible:

- **Proxy de desarrollo**: `/api` y `/archivos` responden contra `VITE_BACKEND_HOST` (por defecto `http://localhost:8080`; en Docker `http://host.docker.internal:8080`).
- **Sesión visible** (`docs/inventario-front-end-web/cliente-sesion.md`): servidor caído muestra "Sin conexión con el servidor" con "Reintentar"; un 500 deja visible el código de soporte; un corte de red al renovar no devuelve al login; la expiración real explica el motivo y el logout voluntario no.
- **SSE real** (`docs/inventario-front-end-web/sse-cliente.md`): iniciar sesión, crear un registro en otra pestaña y comprobar la actualización; repetir tras logout/login. Sigue **pendiente** y no puede cerrarse desde Node.

## Diagnóstico del proxy de desarrollo

| Síntoma | Comprobación |
| --- | --- |
| 502 en `/api` desde el navegador | La API escucha en el puerto destino y `VITE_BACKEND_HOST` apunta a ese puerto. |
| La API responde en el host pero no en Docker | Dentro del contenedor `localhost` es el propio contenedor: mantener `host.docker.internal` (definido con `host-gateway` en `docker-compose.yml`). |
| La API escucha solo en `127.0.0.1` del host | El contenedor necesita un destino alcanzable, no el loopback del contenedor. |
| Imágenes o firmas no cargan | Revisar las URLs firmadas bajo `/archivos`. |
| `npm run preview` no reenvía `/api` | Es esperado: el proxy vive solo en `server` de `vite.config.js`. |

## Checklist de cierre

- [ ] `npm run lint` y `npm test` terminan sin errores y sin API en vivo.
- [ ] `npm run build` genera `frontend/dist/` sin advertencias nuevas.
- [ ] Las pruebas agregadas cubren la regla pedida y fallan sin el cambio.
- [ ] Las cifras reportadas son de la corrida actual, no de registros históricos.
- [ ] La comprobación manual de SSE permanece listada como pendiente si no se hizo en navegador.
