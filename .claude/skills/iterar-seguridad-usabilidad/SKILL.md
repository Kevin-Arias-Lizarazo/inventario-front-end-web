---
name: iterar-seguridad-usabilidad
description: "Trigger: iterar, mejorar seguridad, mejorar usabilidad, hardening o UX del cliente React/Vite de Inventario. Itera el frontend en ciclos cortos con evidencia y prueba."
license: Apache-2.0
metadata:
  author: "camilo"
  version: "1.0"
---

## Activation Contract

Cargar cuando el usuario pida mejorar seguridad o usabilidad del cliente web (`frontend/`), endurecer el manejo de sesión en el navegador o iterar sobre la interfaz y su documentación. La API, la base de datos y su despliegue pertenecen a otro repositorio; no entran en esta iteración.

## Hard Rules

- Sin autorización explícita ("puedes ejecutar") no ejecutar comandos que modifiquen el entorno; no añadir dependencias sin preguntar.
- `restart: "no"` siempre en los archivos `docker-compose*.yml`. Prohibido `always`, `unless-stopped` y `on-failure`. Los contenedores se levantan y se detienen a mano.
- El token de acceso y el token CSRF se mantienen en memoria (`frontend/src/auth/token.js`). Nunca guardarlos en `localStorage`, `sessionStorage` ni variables `VITE_*`.
- Toda petición a `/api` pasa por `frontend/src/api.js`; `frontend/src/instalacion-api.js` es el único helper separado. No repetir cabeceras de autenticación ni CSRF en componentes.
- Los contratos bajo `/api` y `/archivos` son del repositorio de la API. Un cambio de contrato se coordina antes de tocar el cliente.
- Una iteración = un hallazgo, un cambio pequeño, su prueba en `frontend/test/` y su verificación.
- Nunca debilitar un control existente para ganar usabilidad; buscar la alternativa que mantenga ambos.

## Ejes de auditoría

| Eje | Qué revisar |
| --- | --- |
| Inyección y DOM | Uso de `dangerouslySetInnerHTML`, `innerHTML`, HTML devuelto por la API, atributos `href`/`src` construidos con datos externos y mensajes mostrados como HTML. |
| Sesión en el navegador | Tokens en memoria, cookie de renovación HttpOnly, renovación ante 401, cierre de sesión y streams SSE sin usuario. |
| CSRF y cliente HTTP | Obtención del token en `/api/auth/csrf` y envío de `X-XSRF-TOKEN` desde `src/api.js`; excepciones declaradas; descargas autenticadas. |
| CSP y dependencias | Cabeceras CSP del servidor que publica `dist/`, ausencia de CDN externos, lockfile actualizado y dependencias sin uso. |
| Accesibilidad y usabilidad | Etiquetas, foco, navegación por teclado, `aria-live`, contraste, errores en contexto y estados de carga, vacío y error. |
| Diseño responsive | Tablas, modales y menús en pantallas estrechas y con zoom del 200 %. |
| Bundle y build | Resultado de `npm run lint`, `npm test`, `npm run build` y tamaño de `frontend/dist/`. |

## Prioridades

| Hallazgo | Prioridad |
| --- | --- |
| Inyección DOM, secreto expuesto en el bundle o token persistido en el navegador | P0: corregir ya |
| CSRF, sesión, SSE sin autenticar o bloqueo de acciones del usuario | P1 |
| Endurecimiento defensivo, detalles de accesibilidad o mejora estética | P2 |

## Execution Steps

1. Leer `../docs/inventario-front-end-web/reglas.md` (repositorio principal), `README.md` y `references/checklist.md`; revisar `git status` para no repetir trabajo ya realizado.
2. Elegir el eje de la iteración (seguridad o usabilidad); si el usuario no lo indicó, alternar respecto a la iteración anterior.
3. Auditar contra el checklist y citar evidencia `archivo:línea`; sin evidencia no hay hallazgo.
4. Presentar como máximo tres hallazgos priorizados y recomendar uno. Esperar confirmación.
5. Implementar el hallazgo elegido, con su prueba en `frontend/test/` cuando sea verificable sin navegador.
6. Verificar con `npm run lint`, `npm test` y `npm run build` desde `frontend/` (con autorización previa).
7. Entregar el reporte usando `assets/reporte-iteracion.md`. No recrear un directorio `reportes/`: este repositorio no lo contiene.

## Output Contract

Responder en español neutro y de forma breve:

- Hallazgo atendido, prioridad y ámbito afectado (desarrollo local, build estático o ambos).
- Archivos creados o modificados.
- Qué se verificó y qué queda sin verificar; si no hubo autorización para ejecutar, indicarlo.
- Siguiente hallazgo sugerido.

## References

- `references/checklist.md` — checklist de seguridad y usabilidad del frontend.
- `assets/reporte-iteracion.md` — plantilla del reporte de iteración.
- `../../../../docs/inventario-front-end-web/reglas.md` — reglas del cliente (repositorio principal).
