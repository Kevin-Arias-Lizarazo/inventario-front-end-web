# Lector de códigos: contrato de captura por lotes

El lector arma un lote en pantalla y espera a que el operador lo confirme. No crea ni corrige registros automáticamente.

## Secuencia

1. **Destino:** código de empleado (`E`) o de proyecto (`P`).
2. **Ítems:** herramientas (`H`) o consumibles (`C`); se pueden escanear varios.
3. **FIN:** cierra el lote; se revisa en pantalla y se pulsa "Confirmar".
4. **Devolución:** `DV` → empleado → códigos de herramienta → `FIN`.

## Reglas de captura

| Situación | Resultado en la interfaz |
| --- | --- |
| Código desconocido | El ítem queda "pendiente de acomodar" y **no** se abre ningún formulario automático; el operador lo toca y decide. |
| Stock insuficiente | Aviso con las unidades disponibles y mini-formulario "Incrementar stock"; requiere acción del operador. |
| Creación exprés | Mini-formularios que el operador completa y confirma; nada se guarda solo. |
| Buffer | La captura se conserva en `localStorage`. Nunca guardar tokens ahí. |
| Hardware | El lector debe comportarse como teclado USB y el campo de captura debe tener el foco. |

## Checklist

- [ ] Escanear `E`/`P`, varios `H`/`C` y `FIN` deja un lote revisable.
- [ ] Un código inexistente no abre diálogos por su cuenta.
- [ ] Los avisos de stock y las creaciones exprés esperan confirmación.
- [ ] Si el lector no escribe, se comprueba el foco del campo antes de culpar al lector.
