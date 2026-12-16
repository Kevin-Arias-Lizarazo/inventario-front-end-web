---
name: entorno-pruebas-cliente
description: "Trigger: npm test, oxlint, npm run build, preview, verificar el cliente React/Vite. Ejecuta lint, pruebas Node sin DOM y build, y deja aparte la comprobación manual de SSE."
license: Apache-2.0
metadata:
  author: "camilo"
  version: "1.0"
---

## Activation Contract

Cargar cuando haya que verificar un cambio del cliente React + Vite: `npm run lint`, `npm test`, `npm run build`, `npm run preview` o la comprobación manual en navegador. Las pruebas de Node no necesitan la API en vivo; la navegación real, las fotos firmadas y el SSE sí.

## Hard Rules

- Node 22 es regla del proyecto. `frontend/package.json` no declara `engines`: npm no impone la versión. Instalar una sola vez con `npm ci` desde `frontend/`.
- `npm test` ejecuta `node --test "test/*.test.js"`: sin dependencias de prueba adicionales, sin DOM y sin API en vivo. Las pruebas son de ayudante (con `fetch` o `EventSource` simulados) o estructurales (lectura de fuentes con `readFileSync`).
- `npm run lint` ejecuta Oxlint con `frontend/.oxlintrc.json` (`react/rules-of-hooks` en error; `react/only-export-components` en aviso) y tampoco contacta la API.
- `npm run build` ejecuta `vite build`, limpia y escribe `frontend/dist/`. `npm run preview` sirve ese build sin reenviar `/api` ni `/archivos`: el proxy de `vite.config.js` existe solo en `server`.
- La comprobación manual de SSE en navegador sigue pendiente (`docs/inventario-front-end-web/sse-cliente.md`). Un `EventSource` falso no certifica el navegador real; no marcarla como hecha desde Node.
- Las cifras de suites de la documentación son registros históricos: repetir `npm test` antes de citar un número.
- `VITE_BACKEND_HOST` es la única variable de entorno; la lee `vite.config.js` y no entra en `dist/`. Cambiarla exige reiniciar `npm run dev`.
- Sin autorización explícita no ejecutar comandos que modifiquen el entorno; sin dependencias de prueba nuevas.
- `restart: "no"` en todo `docker-compose*.yml`; `docker compose up --build -d` y `docker compose down` se ejecutan a mano.

## Decision Gates

| Comprobación | Comando desde `frontend/` | ¿API en vivo? |
| --- | --- | --- |
| Lógica pura, ayudantes, motores | `npm test` | no |
| Contrato de un componente o pantalla | `npm test` con prueba estructural | no |
| Estilo y reglas de hooks | `npm run lint` | no |
| Bundle de producción | `npm run build` | no |
| Resultado estático local | `npm run preview` | no (sin proxy) |
| Proxy, sesión visible, fotos firmadas, SSE real | `npm run dev` y lista manual | sí |

## Execution Steps

1. Leer `references/pruebas-y-verificacion.md` y `../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md`; revisar `git status` antes de ejecutar.
2. Situar la comprobación en la tabla de decisión y, si el cambio pide una prueba nueva, crearla en `frontend/test/` antes de implementar.
3. Desde `frontend/`, y con autorización, ejecutar en orden: `npm run lint`, `npm test`, `npm run build`.
4. Si el cambio toca SSE, sesión, proxy o despliegue estático, recorrer la lista manual correspondiente y separar lo verificado de lo pendiente.
5. Registrar archivos de prueba y conteo exacto observado; no reutilizar registros históricos.
6. Reportar el resultado sin declarar completado lo que solo se comprobó con simulaciones.

## Output Contract

Responder en español neutro y breve:

- Resultado de `npm run lint`, `npm test` (archivos y conteo exacto) y `npm run build`, con el directorio `frontend/dist/` generado.
- Comprobación manual realizada en navegador y la que queda pendiente, con el documento que la describe.
- Pruebas agregadas en `frontend/test/` y comportamiento que cubren.
- Si no hubo autorización para ejecutar, indicarlo y no afirmar resultados.

## References

- `references/pruebas-y-verificacion.md` — catálogo de pruebas, recetas y diagnóstico del proxy.
- `../../../../docs/inventario-front-end-web/desarrollo-y-pruebas.md` — entorno, variables, pruebas, build y checklist.
- `../../../../docs/inventario-front-end-web/sse-cliente.md` — reintentos y comprobación manual pendiente de SSE.
- `../../../../docs/inventario-front-end-web/cliente-sesion.md` — errores visibles que la verificación manual debe confirmar.
- `../../../../docs/inventario-front-end-web/reglas.md` — comandos y política de dependencias.
