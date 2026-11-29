# Pantallas de administración: reglas visibles

Mantenimiento debe dejar claro cuándo una acción sigue en curso, qué falló y qué estado tiene el sistema. Las reglas de la API no se reescriben en la interfaz.

## Reglas

- Mientras se genera un backup o se descarga un ZIP, los botones de la sección quedan deshabilitados y el botón activo muestra la etiqueta del proceso, por ejemplo "Generando backup…".
- Los fallos se muestran en español con `role="alert"`; nunca solo en la consola.
- El nombre del archivo `.db` se compone en el cliente: `inventario-backup-AAAA-MM-DD_HHMM.db` (hora local), para que descargas sucesivas no se pisen.
- El panel "Estado del sistema" se alimenta de `GET /api/sistema/estado`: estados de carga, error con "Reintentar" y actualización tras cada acción de backup o restauración.
- Las pantallas de administración e instalación se cargan con `React.lazy` para mantener el bundle principal por debajo de ~500 kB; última medición: 463,78 kB.

## Checklist

- [ ] Un doble clic durante una descarga no inicia una segunda acción.
- [ ] Un fallo de backup deja un mensaje visible y accesible.
- [ ] El archivo descargado incluye fecha y hora local.
- [ ] El panel de estado muestra avisos y se actualiza tras cada acción.
- [ ] `npm run build` no emite el aviso de tamaño de Vite.
