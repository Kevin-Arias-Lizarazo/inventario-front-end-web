# Actualizaciones en vivo: reglas del cliente SSE

`src/sse-conexion.js` mantiene un único stream y sus reintentos. El objetivo es que la pantalla vuelva a datos frescos sin cerrar la sesión por un corte de red.

## Ciclo de vida

- Abrir el stream solo con usuario autenticado; tras el login se abre una sola vez.
- Cerrarlo al logout: se cancelan los reintentos y se ignoran errores o renovaciones tardías.
- Los errores del stream nunca cierran la sesión; esa decisión pertenece solo al cliente HTTP.

## Reintentos

| Situación | Conducta esperada |
| --- | --- |
| Rechazo 401, 429 o 5xx | Reintentar con esperas crecientes de 2, 5, 15, 30 y 60 s; después, cada 60 s. |
| Varios rechazos seguidos | Un único reintento pendiente a la vez; nunca un bucle rápido. |
| Reconexión correcta | La espera vuelve a 2 s y cada vista suscrita recarga una vez. |

`auth:renovada` provoca una reconexión inmediata si el stream estaba caído. Si estaba sano, no hace nada.

## Pendiente

- [ ] Prueba manual en navegador: iniciar sesión, crear un registro en otra pestaña y comprobar la actualización; repetir tras logout/login. La verificación previa fue automatizada y el comportamiento real de `EventSource` sigue sin comprobarse en un navegador.
