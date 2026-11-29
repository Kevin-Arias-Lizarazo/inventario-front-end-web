# Sesión y errores: contrato de experiencia del cliente

La sesión debe sobrevivir a cortes breves de red y explicar cualquier fallo con texto útil. Estas son reglas de interfaz: el contrato HTTP pertenece a la API externa.

## Errores visibles

| Situación | Mensaje y conducta esperada |
| --- | --- |
| Servidor apagado o fallo de red | "Sin conexión con el servidor" con botón "Reintentar". Nunca exponer `Failed to fetch`. |
| 502/503/504 sin JSON | El mismo aviso de conexión y la opción de reintento. |
| 4xx con `{mensaje}` | Mostrar el texto de la API sin cambios; se conservan los errores contextuales de cada formulario. |
| 500 con `requestId` | Conservar el mensaje de la API y agregar `(código de soporte: <id>)`. |

`ErrorApi` expone `estado` y `requestId` además del mensaje en español. Las pantallas muestran ese mensaje; no reinterpretan el código.

## Renovación silenciosa

- `conRenovacion` es compartido por `peticion` y `descargar`: ante un 401 con renovación válida, renovar y reintentar una vez, sin eventos de cierre.
- Un fallo de red durante la renovación **no** cierra la sesión: solo falla esa petición.
- `asegurarCsrf` obtiene el token de forma perezosa antes de la primera escritura si no estaba en memoria; no hace falta recargar la página.

## Cierre y avisos

- Solo un refresh rechazado emite `auth:cerrada` con `motivo: 'expirada'`.
- En ese caso `Login.jsx` muestra el aviso en la misma URL y conserva la ruta de destino.
- Un "Cerrar sesión" voluntario o una visita nueva **no** muestran el aviso de expiración.

## Checklist

- [ ] Con el servidor caído aparece "Sin conexión con el servidor" y "Reintentar".
- [ ] Un 500 deja visible el código de soporte.
- [ ] Un corte de red al renovar no devuelve al usuario al login.
- [ ] La expiración real explica el motivo; el logout voluntario no lo hace.
