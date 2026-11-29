# Instrucciones del proyecto (solo frontend)

Este repositorio contiene únicamente el cliente web de Inventario: React + Vite. Consume una API REST externa bajo `/api` y archivos bajo `/archivos`. La API, la base de datos y el despliegue de esa API pertenecen a un repositorio separado y no se documentan ni se modifican aquí.

## Stack

- React 19, React Router 7, Vite 8 y Node 22.
- JavaScript y JSX (sin TypeScript).
- Oxlint para análisis estático y `node --test` para pruebas.
- Docker solo para el servidor de desarrollo del frontend.

## Estructura

```text
frontend/
  src/
    App.jsx             rutas principales
    pages/              pantallas y vistas de detalle
    components/         componentes reutilizables
    auth/               sesión, token de acceso y CSRF en memoria
    api.js              cliente HTTP central
    instalacion-api.js  helper del formulario de instalación
    sse-conexion.js     actualizaciones en tiempo real
    secciones.js        secciones y submenús
  test/                 pruebas node --test
  public/               recursos estáticos
  Dockerfile            imagen de desarrollo
  vite.config.js        proxy y salida de build
docker-compose.yml      servicio frontend
```

## Convenciones

- Las rutas viven en `src/App.jsx`; las pantallas, en `src/pages/`, y los componentes compartidos, en `src/components/`. Los submenús se definen en `src/secciones.js`.
- `src/api.js` es el cliente HTTP central: agrega `Authorization: Bearer`, el encabezado `X-XSRF-TOKEN`, renueva la sesión ante un 401 y convierte fallos en errores con mensaje en español. El único helper separado es `src/instalacion-api.js`. No añadir nuevos clientes `fetch` en componentes ni repetir cabeceras.
- La sesión se gestiona en `src/auth/`: el token de acceso y el token CSRF se guardan en memoria (`token.js`); la cookie de renovación la gestiona la API. Nunca guardar tokens en `localStorage` ni en `sessionStorage`.
- Las actualizaciones en vivo pasan por `src/sse-conexion.js`: la conexión solo se abre con usuario autenticado y se cierra al finalizar la sesión.
- Los mensajes visibles para el usuario y los textos de documentación se escriben en español neutro. Los identificadores existentes se mantienen sin renombrar.
- Toda lógica nueva comprobable sin navegador lleva una prueba en `frontend/test/`.
- No se añaden dependencias nuevas sin consultar previamente.

## Pantallas y rutas

- Cinco secciones: Empleados, Inventario, Proyectos, Compras y Administración, más Home en `/`. `Layout` aporta la barra lateral y la barra superior; `SeccionTabs` define los submenús.
- Los detalles por URL viven en pantallas como `DetalleEmpleado` y `DetalleHerramienta`: conservar la ruta al recargar o al volver del login.
- `Login.jsx` ofrece "Recuperar contraseña" con `secretoRoot`. `Usuarios.jsx` y `Auditoria.jsx` son exclusivas de ADMIN.
- Otras pantallas: `MiCuenta.jsx`, `Mantenimiento.jsx`, `Busqueda.jsx` y `AsignacionesMateriales.jsx` (pestaña Proyectos).
- Las descargas usan `descargar()` (fetch autenticado); nunca `<a href>` para archivos protegidos.

## Comandos

Desde `frontend/` (Node 22):

```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview
```

Desde la raíz del repositorio (Docker):

```bash
docker compose up --build -d
docker compose down
```

El build genera `frontend/dist/`. Para publicarlo, sirva ese directorio con un servidor estático que redirija las rutas desconocidas a `index.html`. La API debe estar disponible bajo `/api` y `/archivos`.

## Prohibido: arranque o reinicio automático (regla del dueño)

Ningún contenedor, servicio ni programa del proyecto puede levantarse solo. **No se habilita por ningún motivo**, ni en desarrollo ni en producción:

- En todos los `docker-compose*.yml` va `restart: "no"`. Prohibido `always`, `unless-stopped` y `on-failure`.
- Prohibido usar `docker run --restart` con cualquier valor que no sea `no`.
- Prohibido registrar Docker Desktop o cualquier script del proyecto en el inicio de Windows: clave `Run` del registro, carpeta de Inicio o tareas programadas.

Los contenedores se levantan y se detienen siempre a mano.

## Contratos de API

Los contratos bajo `/api` y `/archivos` son responsabilidad del repositorio de la API. Este cliente los consume: no redefine rutas del servidor, esquemas de base de datos ni reglas de autenticación del lado servidor.

## Contratos API que consume el cliente

- La API externa es dueña de los endpoints; aquí solo se consumen y se reflejan sus consecuencias en la interfaz.
- Listados: `/paginado?pagina&tamano&q&campo&orden&dir` devuelve `{contenido,pagina,tamano,total,totalPaginas}`, con `tamano` ≤ 100. Filtrar y ordenar en el servidor con `useListaPaginada` y debounce; evitar filtros en memoria como los del antiguo `DetalleHerramienta`.
- El dinero llega como centavos enteros y se formatea en el cliente (`formato.js`).
- `/api/compras` es el contrato unificado de compras: precios, totales, pagos y saldo. El cliente muestra esos valores; no reimplementa sus reglas.

## Skills del proyecto

| Skill | Cuándo | Ruta |
| --- | --- | --- |
| `iterar-seguridad-usabilidad` | Iterar mejoras de seguridad y usabilidad del cliente React/Vite | `.claude/skills/iterar-seguridad-usabilidad/SKILL.md` |
