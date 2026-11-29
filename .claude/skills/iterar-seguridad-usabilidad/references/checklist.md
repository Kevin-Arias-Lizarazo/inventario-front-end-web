# Checklist de iteración del frontend

Marcar cada punto como OK / Hallazgo / No aplica. Cuando el resultado dependa del entorno, indicar LOCAL (`npm run dev`) o ESTÁTICO (`npm run build`).

## Seguridad

### Inyección y DOM

- [ ] No hay `dangerouslySetInnerHTML`, `innerHTML` ni `insertAdjacentHTML` con datos de la API o del usuario.
- [ ] Los valores devueltos por la API se renderizan como texto, nunca como HTML.
- [ ] Las URLs de `/archivos` y cualquier `href` o `src` construido con datos externos se validan antes de usarse.
- [ ] Los mensajes de error se muestran como texto y no se interpreta su contenido como marcado.

### Sesión y almacenamiento en el navegador

- [ ] El token de acceso y el token CSRF viven solo en memoria (`frontend/src/auth/token.js`).
- [ ] No se guardan tokens, secretos ni contraseñas en `localStorage`, `sessionStorage` ni variables `VITE_*`.
- [ ] La cookie de renovación se envía con `credentials: 'include'` y no se lee desde JavaScript.
- [ ] Ante un 401 de sesión expirada se limpia el token y se vuelve al inicio de sesión conservando la ruta solicitada.
- [ ] `frontend/src/sse-conexion.js` no abre la suscripción sin usuario autenticado y la cierra al cerrar sesión.
- [ ] Al cerrar sesión no quedan temporizadores ni conexiones abiertas.

### CSRF y cliente HTTP

- [ ] `frontend/src/api.js` obtiene el token desde `/api/auth/csrf` y envía `X-XSRF-TOKEN` con el valor del cuerpo de la respuesta.
- [ ] Las peticiones sin CSRF se limitan a las excepciones declaradas en `src/api.js`.
- [ ] No hay `fetch` directo en componentes que omita autorización, CSRF o renovación de sesión.
- [ ] Las descargas usan el helper autenticado del cliente, no un enlace `<a href>` a `/api`.

### CSP y dependencias

- [ ] El servidor que publica `dist/` define una CSP sin `unsafe-inline` innecesario.
- [ ] La interfaz no depende de fuentes, iconos ni scripts descargados en tiempo de ejecución desde CDN.
- [ ] `package-lock.json` está actualizado y no hay dependencias nuevas sin uso.
- [ ] `npm audit` no reporta vulnerabilidades altas sin mitigar (ejecutar solo con autorización).
- [ ] `VITE_BACKEND_HOST` solo indica el origen de la API y no contiene credenciales.

## Usabilidad

### Errores y estados

- [ ] Los errores de la API se muestran en español, junto al campo afectado o en una región `aria-live`, no solo en la consola.
- [ ] Los listados tienen estados de carga, vacío y error.
- [ ] Las acciones destructivas piden confirmación antes de ejecutarse.
- [ ] Los formularios validan antes de enviar, enfocan el primer error y responden a la tecla Enter.

### Accesibilidad

- [ ] Cada campo tiene una etiqueta asociada; los botones tienen texto accesible o `aria-label`.
- [ ] Menús, tablas y modales se recorren por teclado con foco visible.
- [ ] Los avisos de estado se anuncian mediante `aria-live`.
- [ ] El contraste de texto e iconos es suficiente.
- [ ] Los modales se cierran con Escape y devuelven el foco al elemento de origen.

### Diseño responsive

- [ ] Las tablas y tarjetas se adaptan a pantallas estrechas sin desplazamiento horizontal involuntario.
- [ ] Los modales y menús siguen siendo utilizables con zoom del 200 %.
- [ ] La navegación principal permanece accesible en tamaños pequeños.

### Bundle y build

- [ ] `npm run lint`, `npm test` y `npm run build` terminan sin errores.
- [ ] `npm run preview` sirve `dist/` correctamente (LOCAL).
- [ ] El servidor final redirige las rutas desconocidas a `index.html` (ESTÁTICO).
- [ ] `dist/` y `node_modules/` no se versionan.
- [ ] `docker-compose.yml` mantiene solo el servicio `frontend` y `restart: "no"`.
