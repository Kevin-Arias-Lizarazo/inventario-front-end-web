# Asistente de instalación: contrato de interfaz

La primera instalación se completa en el navegador con un token temporal y validación local previa al envío. La configuración del servidor queda fuera de este documento.

## Token de instalación

- Es de un solo uso y se regenera en cada reinicio mientras la instalación está pendiente; un token viejo debe mostrarse como inválido junto a su campo.
- El operador lo obtiene de los registros de arranque, del script de instalación o de `/data/install-token`, según la guía de operación.
- El cliente envía el token recortado tanto en la cabecera `X-Install-Token` como en el campo del formulario.
- Los caracteres no ASCII o no imprimibles se rechazan localmente con "Token de instalación inválido", sin realizar la petición.

## Formulario

- Contraseña de root: mínimo 8 caracteres y confirmación coincidente; la validación local evita llamar a la API.
- Secreto de recuperación: se muestra **una sola vez** al terminar y la interfaz pide guardarlo.
- Importación opcional de un archivo `.db` y/o `.zip`: exige escribir `SOBRESCRIBIR` de forma explícita para confirmar el reemplazo.
- Cada error se asocia a su campo con `aria-invalid` y `aria-describedby`, usa `role="alert"` y lleva el foco al control culpable.

## Checklist

- [ ] El token se envía en cabecera y en campo; un 403 se ve junto al token.
- [ ] Un token con caracteres raros falla antes de enviar el formulario.
- [ ] El secreto de recuperación no se puede volver a mostrar después.
- [ ] La importación solo reemplaza datos después de `SOBRESCRIBIR`.
