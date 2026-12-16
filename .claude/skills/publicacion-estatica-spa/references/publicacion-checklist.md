# Lista de verificación del sitio estático

Fuentes: `../../../../../docs/inventario-front-end-web/despliegue-estatico.md`, `../../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md`, `../../../../../docs/inventario-front-end-web/reglas.md`, `frontend/vite.config.js` y `frontend/package.json`.

## Qué se publica

| Tema | Regla para el sitio estático |
| --- | --- |
| Salida | `frontend/dist/`, generado por `npm run build` (`vite build`, con `emptyOutDir: true`). |
| Proceso propio | Ninguno: es un sitio estático. `docker-compose.yml` solo contiene el servicio de desarrollo `frontend` con `restart: "no"`. |
| Fallback SPA | Cualquier ruta desconocida devuelve `index.html`. |
| Rutas de API | `/api` y `/archivos` se proxyan al destino de la API; en desarrollo lo hace `vite.config.js`. |
| CORS | Sin proxy, orígenes exactos `http://localhost:5173` y `http://127.0.0.1:5173`, con `credentials: true`; nunca `origin: '*'`. |
| Imágenes y firmas | URLs firmadas de corta duración en `fotoUrl`/`firmaUrl` (`/archivos/<id>?exp=&sig=`), para que los `<img src>` funcionen. |
| CSP | La define el servidor estático que entrega `index.html`: `default-src 'self'`, `img-src 'self' data: blob:`, `frame-ancestors 'none'`. Sin CDN. |
| Cookies | Si la SPA y la API quedan en sitios distintos, revisar `SameSite`/`Secure`; el JavaScript del cliente no puede compensarlo. |

## Por qué el fallback importa aquí

El cliente resuelve las rutas en el navegador con React Router (rutas en `frontend/src/App.jsx`). Las rutas de detalle por URL (`/empleados/:id`, `/inventario/herramientas/:id`, `/proyectos/:id`) deben conservar la ruta al recargar o al volver del login, y `/mi-cuenta` existe aunque no esté en el menú. Si el servidor responde 404 antes de entregar `index.html`, esas pantallas no llegan a montarse. Dentro de la aplicación, una ruta desconocida muestra Home, pero solo después de que el servidor entregue `index.html`.

## Diferencia entre desarrollo, preview y publicación

| Entorno | Origen del contenido | `/api` y `/archivos` | Uso |
| --- | --- | --- | --- |
| `npm run dev` | Servidor de Vite en el puerto 5173 | Proxy de `vite.config.js` a `VITE_BACKEND_HOST` (`http://localhost:8080` por defecto; en Docker `http://host.docker.internal:8080`) | Desarrollo local. |
| `npm run preview` | `frontend/dist/` | No reenvía nada: el proxy solo existe en `server` | Comprobar el build en local, sin API. |
| Publicación | `frontend/dist/` en el servidor o proveedor elegido | Proxy inverso o CORS de orígenes exactos | Uso real. |

`VITE_BACKEND_HOST` es la única variable de entorno del cliente, la resuelve `vite.config.js` y `npm run build` no la incorpora a `dist/`.

## Lista de verificación (marcar OK / Pendiente / No aplica)

### Fallback de SPA

- [ ] La recarga directa de una ruta interna (por ejemplo `/inventario/herramientas`) sirve `index.html` y no un 404 del servidor.
- [ ] La recarga directa de una ruta de detalle (por ejemplo `/proyectos/:id`) conserva la ruta y la pantalla vuelve a montarse.
- [ ] Una ruta desconocida también entrega `index.html` (la aplicación muestra Home).
- [ ] El servidor no reescribe rutas de `/api` ni de `/archivos` hacia `index.html`.

### Acceso a la API

- [ ] Con proxy inverso: `/api` y `/archivos` en el mismo origen del sitio llegan al destino de la API, con las cabeceras `Authorization` y `X-XSRF-TOKEN` y la cookie de renovación intactas.
- [ ] Sin proxy: la API acepta CORS desde el origen exacto del sitio publicado, con `credentials: true`; `origin: '*'` no se usa.
- [ ] Las descargas protegidas siguen pasando por `descargar()` de `src/api.js` y la respuesta de la API no es interceptada por el servidor estático.
- [ ] El resto de la API cubierta por el contrato (`/api/compras`, `/api/reportes/*.pdf`, `/api/sincronizacion/*`) responde desde el destino publicado.

### Imágenes, firmas y recursos

- [ ] Las fotos y firmas cargan con su URL firmada (`/archivos/<id>?exp=&sig=`) en `fotoUrl`/`firmaUrl`.
- [ ] No se solicitan recursos a dominios externos (fuentes, iconos, scripts): todo sale del propio sitio.
- [ ] La CSP entregada con `index.html` es `default-src 'self'`, `img-src 'self' data: blob:` y `frame-ancestors 'none'`.

### Cookies y sesión

- [ ] Si la SPA y la API comparten sitio, la cookie de renovación viaja con `credentials: 'include'` y el flujo de renovación funciona.
- [ ] Si quedan en sitios distintos, la revisión de `SameSite`/`Secure` está registrada como pendiente del repositorio de la API y no se compensa desde el cliente.

### Operación

- [ ] Ningún servicio de publicación se registra para iniciarse solo; los contenedores que existan usan `restart: "no"` y se levantan a mano.
- [ ] `frontend/dist/` y `node_modules/` no se versionan.

## Entrega esperada

Reportar destino elegido, resultado de cada bloque de la lista y puntos que solo pueden comprobarse en el destino real. Un punto no probado en el destino se reporta como pendiente, nunca como completado.
