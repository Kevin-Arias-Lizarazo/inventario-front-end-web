# Servir el cliente estático: restricciones

`npm run build` genera `frontend/dist/`. Ese directorio se publica tal cual: el cliente no necesita un proceso propio.

| Tema | Regla para el sitio estático |
| --- | --- |
| Salida | `frontend/dist/`. |
| Fallback SPA | Cualquier ruta desconocida debe devolver `index.html`. |
| Rutas de API | `/api` y `/archivos` se proxyan al destino de la API; en desarrollo lo hace Vite. |
| CORS | Sin proxy de Vite, usar los orígenes de desarrollo exactos `http://localhost:5173` y `http://127.0.0.1:5173`, con `credentials: true` y nunca `origin: '*'`. |
| Imágenes y firmas | Usar las URLs firmadas de corta duración entregadas en `fotoUrl`/`firmaUrl` (`/archivos/<id>?exp=&sig=`); así los `<img src>` siguen funcionando. |
| CSP | La define el servidor estático que entrega `index.html`: `default-src 'self'`, `img-src 'self' data: blob:` y `frame-ancestors 'none'`. Sin recursos CDN. |
| Cookies | Si la SPA y la API quedan en sitios distintos, revisar `SameSite`/`Secure`; el JavaScript del cliente no puede compensarlo. |

## Checklist

- [ ] La recarga directa de una ruta interna sirve `index.html`.
- [ ] Las fotos y firmas cargan con su URL firmada.
- [ ] No se solicitan recursos a dominios externos.
- [ ] El acceso a la API funciona con el proxy o con CORS de orígenes exactos.
