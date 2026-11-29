# Roadmap del cliente web

Estado de las tareas de interfaz recuperadas del roadmap histórico. Solo se marca como completada la que el registro anterior declaró explícitamente; el resto queda **a confirmar** antes de planificarse.

| Ítem | Estado | Alcance en el cliente |
| --- | --- | --- |
| A.7 — `Contratos.jsx` | a confirmar | Formulario guiado por catálogos (tipo, remuneración, fase y extras) con panel de desglose por snapshot: los valores ya calculados no cambian al editar parámetros. |
| A.5 — Listados estándar | **COMPLETADA 2026-09-06** | Filtros, búsqueda, orden y paginación en cada tabla con `useListaPaginada` y debounce, sin filtrado en memoria. Conviene verificar que no queden tablas con el anti-patrón antiguo. |
| C — Detalle de proyecto con costo | a confirmar | Página `/proyectos/{id}` con empleados, consumibles, materiales, tiempo/estado, costo total y gastos extra visibles. |
| D — Modales a páginas | a confirmar (opcional) | Convertir los formularios de crear/editar en páginas con ruta. |
| Despliegue del build estático | a confirmar | Validar el router, Home y el menú sectorizado al publicar `frontend/dist/`. |

## Criterio para cerrar

- [ ] Cada ítem "a confirmar" se contrasta con el código actual antes de cambiar su estado.
- [ ] Todo cambio de interfaz lleva su prueba correspondiente en `frontend/test/`.
