# Cliente web de Inventario

Cliente web de Inventario: una aplicación de una sola página que consume la API REST de `api-inventario` bajo `/api` y sus archivos bajo `/archivos`. Este repositorio no incluye la API, la base de datos ni su despliegue.

## Stack

- React 19 (`react` y `react-dom` ^19.2.8), React Router 7 (`react-router-dom` ^7.18.2) y `qrcode.react` ^4.2.0.
- Vite 8 (`vite` ^8.2.4, `@vitejs/plugin-react` ^6.0.4), JavaScript y JSX sin TypeScript.
- Oxlint ^1.75.0 para análisis estático y `node --test` para pruebas.
- Node 22; Docker (`node:22-alpine`) solo para el servidor de desarrollo.

## Cómo levantarlo

Con Node 22, desde `frontend/`:

```bash
npm ci
npm run dev       # http://localhost:5173
npm run lint
npm test
npm run build     # genera frontend/dist/
npm run preview
```

La API debe estar accesible en `http://localhost:8080` o en la URL indicada por `VITE_BACKEND_HOST`.

Con Docker, desde la raíz de este repositorio (sin arranque automático, `restart: "no"`):

```bash
docker compose up --build -d
docker compose down
```

## Documentación

La documentación y las reglas del proyecto están en el repositorio principal, en [`../docs/inventario-front-end-web/`](../docs/inventario-front-end-web/).
