---
name: publicacion-estatica-spa
description: "Trigger: publicar dist, sitio estático, fallback de SPA, proxy /api, CSP, /archivos. Configura la publicación de frontend/dist/ con fallback a index.html, proxy y URLs firmadas."
license: Apache-2.0
metadata:
  author: "camilo"
  version: "1.0"
---

## Activation Contract

Cargar cuando se publique `frontend/dist/` o se revise la configuración del servidor estático que sirve el cliente: fallback de rutas, proxy de `/api` y `/archivos`, CORS, CSP y cookies. No cambia el código del cliente ni los contratos de la API; un contrato de `/api` se coordina con `api-inventario`.

## Hard Rules

- Salida: `frontend/dist/`, publicado tal cual. El cliente no necesita un proceso propio y `npm run build` vacía el directorio antes de escribirlo.
- Fallback de SPA: cualquier ruta desconocida devuelve `index.html`. Sin él se rompe la recarga directa de `/empleados/:id`, `/inventario/herramientas/:id` y `/proyectos/:id`.
- `/api` y `/archivos` se proxyan al destino de la API. Sin proxy, la API atiende CORS con los orígenes exactos `http://localhost:5173` y `http://127.0.0.1:5173`, `credentials: true` y nunca `origin: '*'`.
- Imágenes y firmas: usar las URLs firmadas de corta duración de `fotoUrl`/`firmaUrl` (`/archivos/<id>?exp=&sig=`), para que `<img src>` funcione sin cabecera de autorización.
- CSP la define el servidor estático que entrega `index.html`: `default-src 'self'`, `img-src 'self' data: blob:` y `frame-ancestors 'none'`. Sin recursos CDN.
- Cookies: si la SPA y la API quedan en sitios distintos, revisar `SameSite`/`Secure` del lado de la API. El JavaScript del cliente no puede compensarlo.
- `VITE_BACKEND_HOST` solo alimenta el proxy de desarrollo y no entra en `dist/`.
- La corrección de un problema de publicación va en la configuración del servidor estático, no en código del cliente ni en dependencias nuevas.
- Arranque manual: `restart: "no"` en todo `docker-compose*.yml`; ningún servicio de publicación se registra para iniciarse solo.

## Decision Gates

| Destino de publicación | Fallback | `/api` y `/archivos` | CSP |
| --- | --- | --- | --- |
| Servidor estático con proxy inverso (mismo origen) | Regla de reescritura de rutas desconocidas a `index.html` | Proxy al destino de la API | Cabecera en la respuesta que entrega `index.html` |
| Hospedaje estático sin proxy (otro origen) | Regla de rewrite del proveedor a `index.html` | CORS en la API con orígenes exactos y `credentials: true` | Cabeceras o metadatos del proveedor |
| `npm run preview` local | Sirve el build | No reenvía `/api` ni `/archivos` | No aplica |
| `npm run dev` (desarrollo) | No aplica | Proxy de `vite.config.js` | No aplica |

## Execution Steps

1. Leer `references/publicacion-checklist.md` y `../../../../docs/inventario-front-end-web/despliegue-estatico.md`; revisar `git status`.
2. Confirmar `npm run build` desde `frontend/` y que la salida es `frontend/dist/` (con autorización explícita para ejecutar).
3. Elegir el destino en la tabla y aplicar en ese servidor el fallback, el acceso a `/api` y `/archivos`, la CSP y, si aplica, CORS de orígenes exactos.
4. Recorrer la lista de verificación contra el destino real, separando lo comprobado de lo pendiente.
5. Si la SPA y la API quedan en sitios distintos, dejar registrada la revisión de cookies como pendiente del repositorio de la API.
6. Entregar la lista de verificación con el resultado de cada punto.

## Output Contract

Responder en español neutro y breve:

- Destino elegido y salida publicada (`frontend/dist/`).
- Lista de verificación de fallback, proxy o CORS, CSP y URLs firmadas, con OK o pendiente por punto.
- Puntos que solo pueden probarse en el destino real y quedan sin verificar.
- Cambios de contrato o cookies pendientes de coordinar con `api-inventario`.

## References

- `references/publicacion-checklist.md` — lista de verificación detallada del sitio estático.
- `../../../../docs/inventario-front-end-web/despliegue-estatico.md` — restricciones de publicación y checklist oficial.
- `../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md` — build, preview y proxy de desarrollo.
- `../../../../docs/inventario-front-end-web/reglas.md` — comandos, build y contratos que consume el cliente.
