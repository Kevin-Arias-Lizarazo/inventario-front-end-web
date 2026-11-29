# Cliente web de Inventario (React + Vite)

Este repositorio contiene **solo el cliente web** de Inventario. La aplicación consume una API REST externa bajo `/api` y sirve archivos bajo `/archivos`. No incluye el servidor de la API, la base de datos ni el despliegue de esa API: esos elementos pertenecen al repositorio separado de la API.

## Ruta rápida

### 1. Desarrollo local con Node 22

```bash
cd frontend
npm ci
npm run dev
```

Abrir http://localhost:5173. El servidor de desarrollo necesita una API accesible en `http://localhost:8080` (o en la URL indicada por `VITE_BACKEND_HOST`).

### 2. Desarrollo con Docker

Desde la raíz del repositorio:

```bash
docker compose up --build -d
```

Abrir http://localhost:5173. El compose levanta únicamente el contenedor `frontend`; la API se ejecuta por fuera y debe estar disponible en el destino configurado del proxy. Para detener el contenedor:

```bash
docker compose down
```

Los contenedores se levantan y se detienen siempre de forma manual: `restart: "no"` es obligatorio.

### 3. Verificación

```bash
cd frontend
npm run lint    # Oxlint
npm test        # node --test sobre frontend/test/
npm run build   # genera frontend/dist/
npm run preview # sirve el build localmente
```

## Archivos clave

| Archivo | Función |
| --- | --- |
| `frontend/src/App.jsx` | Rutas de la aplicación con React Router. |
| `frontend/src/pages/` | Pantallas y detalles accesibles por URL. |
| `frontend/src/components/` | Componentes reutilizables y componentes de presentación. |
| `frontend/src/api.js` | Cliente HTTP central: autenticación, CSRF, renovación y errores. |
| `frontend/src/auth/` | Estado de sesión, token de acceso y token CSRF en memoria. |
| `frontend/src/sse-conexion.js` | Conexión de actualizaciones en tiempo real por SSE. |
| `frontend/src/secciones.js` | Definición de secciones y submenús. |
| `frontend/vite.config.js` | Servidor de desarrollo, proxy y directorio de salida `dist/`. |
| `frontend/Dockerfile` | Imagen de desarrollo con Node 22 y Vite. |
| `frontend/test/` | Pruebas unitarias con `node --test`. |
| `docker-compose.yml` | Servicio `frontend`, sin arranque automático. |

## Proxy de desarrollo

`VITE_BACKEND_HOST` es la URL base de la API externa que usa el proxy de Vite. El proxy reenvía `/api` y `/archivos` a ese destino; por defecto vale `http://localhost:8080`.

```bash
VITE_BACKEND_HOST=http://127.0.0.1:8081 npm run dev
```

En Docker, el compose usa `http://host.docker.internal:8080` por defecto y mapea `host-gateway` para alcanzar la API que corre en el equipo anfitrión. Esta variable afecta solo al servidor de desarrollo: no se incluye en el bundle generado por `npm run build`.

## Build de producción

`npm run build` genera el sitio estático en `frontend/dist/`. Ese directorio puede servirse con cualquier servidor web estático o proxy inverso. La configuración del servidor debe redirigir las rutas desconocidas a `index.html` (fallback de SPA) y exponer la API bajo `/api` y los archivos bajo `/archivos`.

Este repositorio no genera un archivo ejecutable de servidor ni una imagen productiva. La API, su base de datos, sus respaldos y su despliegue se gestionan en el repositorio separado de la API.

## Contratos de cliente

- `/api` y `/archivos` son contratos consumidos por este cliente y definidos por la API externa.
- Un cambio de contrato requiere coordinación con el repositorio de la API antes de modificar el cliente.
- El dinero se intercambia en centavos enteros; el formato monetario se aplica en el cliente.
- `/api/compras` es el contrato unificado de compras: precios, totales, pagos y saldo por documento. La interfaz solo refleja esos datos.
- `AGENTS.md` resume las convenciones de código; `.claude/skills/iterar-seguridad-usabilidad/` contiene la guía local de iteración.

## Documentación del cliente

| Documento | Qué cubre |
| --- | --- |
| [`docs/cliente-sesion.md`](docs/cliente-sesion.md) | Errores visibles, renovación silenciosa y avisos de sesión. |
| [`docs/sse-cliente.md`](docs/sse-cliente.md) | Ciclo de vida y reintentos de las actualizaciones en vivo. |
| [`docs/lector-codigos.md`](docs/lector-codigos.md) | Captura de códigos por lotes y mini-formularios. |
| [`docs/instalacion-cliente.md`](docs/instalacion-cliente.md) | Asistente de primera instalación, solo interfaz. |
| [`docs/despliegue-estatico.md`](docs/despliegue-estatico.md) | Cómo servir `dist/`, proxy y cabeceras del sitio estático. |
| [`docs/pantallas-admin.md`](docs/pantallas-admin.md) | Mantenimiento, descargas y diagnóstico desde la interfaz. |

## Política de build y dependencias

- El build se valida con Vite 8.2.4 y `source-map-js` 1.2.2, versiones fijadas en el lockfile tras avisos de seguridad.
- Último registro disponible: suite frontend 19/19. Repetir `npm test` antes de publicar.
- No subir dependencias nuevas sin revisión previa.

## Comprobación rápida

- [ ] La API responde en el destino configurado en `VITE_BACKEND_HOST`.
- [ ] `npm run lint`, `npm test` y `npm run build` terminan sin errores.
- [ ] La navegación directa a una ruta interna funciona con el fallback a `index.html`.
- [ ] El contenedor se detuvo con `docker compose down` al terminar.

## Siguiente paso

Para ampliar una pantalla, revisar la estructura en `AGENTS.md` y añadir la prueba correspondiente en `frontend/test/`.
