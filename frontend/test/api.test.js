// Behavior of the shared API client (src/api.js) with a stubbed fetch. Runs on Node's built-in
// test runner: `npm test` (no extra dependencies).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const eventos = [];
globalThis.window = {
  dispatchEvent: (e) => {
    eventos.push(e);
    return true;
  },
};
if (typeof globalThis.CustomEvent === 'undefined') {
  globalThis.CustomEvent = class extends Event {
    constructor(tipo, init) {
      super(tipo);
      this.detail = init?.detail;
    }
  };
}

const {
  get, post, MENSAJE_SIN_CONEXION, MENSAJE_SESION_EXPIRADA, ErrorApi,
  leerConfiguracionNube, guardarConfiguracionNube, activarInstalacionNube,
  leerPendientesNube, reanudarNube, reintentarNube,
  leerNubeHerramientasPaginado, leerNubeMaterialesPaginado, leerNubeConsumiblesPaginado,
  leerNubeEppPaginado, leerNubeCompras, leerNubeAlertasReposicion, leerNubePaginadoCompleto,
  MENSAJE_REPORTE_DEMASIADO_GRANDE, TAMANO_PAGINA_NUBE,
} = await import('../src/api.js');
const token = await import('../src/auth/token.js');

const json = (estado, cuerpo, cabeceras = {}) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json', ...cabeceras } });

/** Queue of responses (or functions) consumed in order by the stubbed fetch. */
let cola = [];
let llamadas = [];
globalThis.fetch = async (url, opciones = {}) => {
  llamadas.push({ url, opciones });
  const siguiente = cola.shift();
  if (!siguiente) throw new Error(`unexpected fetch ${url}`);
  return typeof siguiente === 'function' ? siguiente() : siguiente;
};

beforeEach(() => {
  cola = [];
  llamadas = [];
  eventos.length = 0;
  token.setAccessToken('acceso');
  token.setCsrfToken('csrf');
});

test('server off: a network failure becomes a Spanish message, not "Failed to fetch"', async () => {
  cola = [() => { throw new TypeError('Failed to fetch'); }];
  await assert.rejects(get('/api/proveedores'), (e) => e instanceof ErrorApi && e.message === MENSAJE_SIN_CONEXION && e.estado === 0);
});

test('proxy down (502 HTML page): says the server is unavailable', async () => {
  cola = [new Response('<html>Bad Gateway</html>', { status: 502 })];
  await assert.rejects(get('/api/proveedores'), /El servidor no está disponible/);
});

test('500 keeps the API message and appends the support code (requestId)', async () => {
  cola = [json(500, { mensaje: 'Error interno del servidor', requestId: 'abc-123' })];
  await assert.rejects(get('/api/x'), (e) => e.message === 'Error interno del servidor (código de soporte: abc-123)' && e.requestId === 'abc-123');
});

test('4xx keeps the API message unchanged (validation errors stay in context)', async () => {
  cola = [json(400, { mensaje: 'El nombre es obligatorio' })];
  await assert.rejects(post('/api/proveedores', {}), (e) => e.message === 'El nombre es obligatorio' && e.estado === 400);
});

test('expired access token is renewed silently and the request is retried', async () => {
  cola = [json(401, { mensaje: 'No autorizado' }), json(200, { accessToken: 'nuevo' }), json(200, { ok: true })];
  assert.deepEqual(await get('/api/proveedores'), { ok: true });
  assert.equal(llamadas[1].url, '/api/auth/renovar');
  assert.equal(llamadas[2].opciones.headers.Authorization, 'Bearer nuevo');
  // No logout; the live-update stream is told the session was renewed (fresh sse_token).
  assert.deepEqual(eventos.map((e) => e.type), ['auth:renovada']);
});

test('refresh refused: emits auth:cerrada (motivo expirada) and throws the expired-session message', async () => {
  cola = [json(401, { mensaje: 'No autorizado' }), json(401, { mensaje: 'No autorizado' })];
  await assert.rejects(get('/api/proveedores'), (e) => e.message === MENSAJE_SESION_EXPIRADA);
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].type, 'auth:cerrada');
  assert.equal(eventos[0].detail.motivo, 'expirada');
  assert.equal(token.getAccessToken(), null);
});

test('network failure while renewing does NOT log the user out', async () => {
  cola = [json(401, { mensaje: 'No autorizado' }), () => { throw new TypeError('Failed to fetch'); }];
  await assert.rejects(get('/api/proveedores'), (e) => e.message === MENSAJE_SIN_CONEXION);
  assert.equal(eventos.length, 0);
  assert.equal(token.getAccessToken(), 'acceso');
});

test('missing CSRF token (server was down at page load) is fetched before the first write', async () => {
  token.setCsrfToken(null);
  cola = [json(200, { token: 'csrf-nuevo' }), json(201, { id: 1 })];
  assert.deepEqual(await post('/api/proveedores', { nombre: 'A' }), { id: 1 });
  assert.equal(llamadas[0].url, '/api/auth/csrf');
  assert.equal(llamadas[1].opciones.headers['X-XSRF-TOKEN'], 'csrf-nuevo');
});

// --- Cloud portal helpers (Nube): configuration, activation and pending summary ---

test('nube configuration is read with GET /api/sincronizacion/configuracion', async () => {
  const config = { nubeUrl: 'https://nube.ejemplo.com:8443', nubeUrlOrigen: 'archivo', reinicioRequerido: true };
  cola = [json(200, config)];
  assert.deepEqual(await leerConfiguracionNube(), config);
  assert.equal(llamadas[0].url, '/api/sincronizacion/configuracion');
  assert.equal(llamadas[0].opciones.method, 'GET');
  assert.equal(llamadas[0].opciones.headers.Authorization, 'Bearer acceso');
});

test('saving the cloud URL sends PUT with {nubeUrl} and returns the restart notice', async () => {
  const mensaje = 'Se guardó la URL de la nube. Reinicie el servidor local para aplicarla';
  cola = [json(200, { mensaje })];
  assert.deepEqual(await guardarConfiguracionNube('https://nube.ejemplo.com:8443'), { mensaje });
  assert.equal(llamadas[0].url, '/api/sincronizacion/configuracion');
  assert.equal(llamadas[0].opciones.method, 'PUT');
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { nubeUrl: 'https://nube.ejemplo.com:8443' });
  assert.equal(llamadas[0].opciones.headers['X-XSRF-TOKEN'], 'csrf');
});

test('clearing the cloud URL sends {nubeUrl: null}', async () => {
  cola = [json(200, { mensaje: 'Se borró la URL de la nube. Reinicie el servidor local para aplicarla' })];
  await guardarConfiguracionNube(null);
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { nubeUrl: null });
});

test('a rejected URL save keeps the API message (e.g. 400 validation)', async () => {
  cola = [json(400, { mensaje: 'nubeUrl: Debe ser una URL http o https' })];
  await assert.rejects(
    guardarConfiguracionNube('nube.ejemplo.com'),
    (e) => e instanceof ErrorApi && e.message === 'nubeUrl: Debe ser una URL http o https' && e.estado === 400,
  );
});

test('activation posts the token and the optional label to /api/activacion/instalacion', async () => {
  cola = [json(201, { instalacionId: 'inst-1' })];
  assert.deepEqual(await activarInstalacionNube('tok-abc', 'Equipo mostrador'), { instalacionId: 'inst-1' });
  assert.equal(llamadas[0].url, '/api/activacion/instalacion');
  assert.equal(llamadas[0].opciones.method, 'POST');
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { token: 'tok-abc', etiqueta: 'Equipo mostrador' });
});

test('activation without a label sends only the token', async () => {
  cola = [json(201, { instalacionId: 'inst-2' })];
  await activarInstalacionNube('tok-abc');
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), { token: 'tok-abc' });
});

test('a refused activation (401/409/403) keeps the API message in Spanish', async () => {
  cola = [json(409, { mensaje: 'La instalación ya está activada en la nube' })];
  await assert.rejects(activarInstalacionNube('tok-viejo'), (e) => e.message === 'La instalación ya está activada en la nube' && e.estado === 409);
  cola = [json(403, { mensaje: 'Acceso denegado' })];
  await assert.rejects(activarInstalacionNube('tok-abc'), (e) => e.message === 'Acceso denegado' && e.estado === 403);
  // A 401 renews the session once; when the endpoint still refuses, its message survives.
  cola = [
    json(401, { mensaje: 'No autorizado' }),
    json(200, { accessToken: 'nuevo' }),
    json(401, { mensaje: 'Token de arranque invalido' }),
  ];
  await assert.rejects(
    activarInstalacionNube('tok-abc'),
    (e) => e.message === 'Token de arranque invalido' && e.estado === 401,
  );
});

test('the pending summary is read with GET /api/sincronizacion/pendientes', async () => {
  const resumen = {
    pendientes: 7, masAntiguoEn: '2026-12-15T10:00:00.000Z', antiguedadMasAntiguaSeg: 120,
    emisor: { estado: 'pausado', pausado: true, motivo: 'Token vencido', notificacionPendiente: true },
    recomendacion: 'Escriba al administrador de la nube',
  };
  cola = [json(200, resumen)];
  assert.deepEqual(await leerPendientesNube(), resumen);
  assert.equal(llamadas[0].url, '/api/sincronizacion/pendientes');
  assert.equal(llamadas[0].opciones.method, 'GET');
});

test('resume and retry are ADMIN POSTs with CSRF that answer the new summary', async () => {
  const resumen = { pendientes: 0, masAntiguoEn: null, antiguedadMasAntiguaSeg: null, emisor: { estado: 'activo' }, recomendacion: 'Todo al día' };
  cola = [json(200, resumen), json(200, resumen)];
  assert.deepEqual(await reanudarNube(), resumen);
  assert.equal(llamadas[0].url, '/api/sincronizacion/reanudar');
  assert.equal(llamadas[0].opciones.method, 'POST');
  assert.equal(llamadas[0].opciones.headers['X-XSRF-TOKEN'], 'csrf');
  assert.deepEqual(await reintentarNube(), resumen);
  assert.equal(llamadas[1].url, '/api/sincronizacion/reintentar');
  assert.equal(llamadas[1].opciones.method, 'POST');
});

test('a SUPERVISOR is refused the ADMIN actions and keeps the API message', async () => {
  cola = [json(403, { mensaje: 'Acceso denegado' })];
  await assert.rejects(reanudarNube(), (e) => e instanceof ErrorApi && e.message === 'Acceso denegado' && e.estado === 403);
  cola = [json(403, { mensaje: 'Acceso denegado' })];
  await assert.rejects(reintentarNube(), (e) => e.estado === 403);
});

// --- Cloud report sources (Reportes dual mode): paginado helpers, compras range and freshness ---

const COMPRA_FIXTURE = [
  { id: 1, numeroFactura: 'F-100', fecha: '2026-03-05', total: 1250075, pagado: 50000, saldo: 1200075, estadoPago: 'PARCIAL', lineas: [] },
];

test('cloud inventory paginado helpers hit their /paginado paths with pagina and tamano', async () => {
  const vacia = { contenido: [], pagina: 0, tamano: 100, total: 0, totalPaginas: 0 };
  cola = [
    json(200, vacia), json(200, vacia), json(200, vacia), json(200, vacia),
  ];
  await leerNubeHerramientasPaginado();
  await leerNubeMaterialesPaginado(2, 30);
  await leerNubeConsumiblesPaginado();
  await leerNubeEppPaginado(1);
  assert.equal(llamadas[0].url, `/api/herramientas/paginado?pagina=0&tamano=${TAMANO_PAGINA_NUBE}`);
  assert.equal(llamadas[1].url, '/api/materiales/paginado?pagina=2&tamano=30');
  assert.equal(llamadas[2].url, `/api/consumibles/paginado?pagina=0&tamano=${TAMANO_PAGINA_NUBE}`);
  assert.equal(llamadas[3].url, `/api/epp/paginado?pagina=1&tamano=${TAMANO_PAGINA_NUBE}`);
  assert.equal(llamadas[0].opciones.method, 'GET');
  assert.equal(llamadas[0].opciones.headers.Authorization, 'Bearer acceso');
});

test('cloud report helpers read X-Replica-Fecha (or X-Replica-FechaDelDato) and return the payload', async () => {
  const pagina = { contenido: [{ id: 1 }], pagina: 0, tamano: 100, total: 1, totalPaginas: 1 };
  cola = [
    json(200, pagina, { 'X-Replica-Fecha': '2026-12-15T10:20:00.000Z' }),
    json(200, [{ tipo: 'EPP' }], { 'X-Replica-FechaDelDato': '2026-12-14T09:00:00.000Z' }),
    json(200, [{ id: 1 }]),
  ];
  const conFecha = await leerNubeHerramientasPaginado();
  assert.deepEqual(conFecha.datos, pagina);
  assert.equal(conFecha.fechaDatos, '2026-12-15T10:20:00.000Z');
  const alertas = await leerNubeAlertasReposicion();
  assert.equal(llamadas[1].url, '/api/alertas/reposicion');
  assert.deepEqual(alertas.datos, [{ tipo: 'EPP' }]);
  assert.equal(alertas.fechaDatos, '2026-12-14T09:00:00.000Z');
  const sinFecha = await leerNubeConsumiblesPaginado();
  assert.equal(sinFecha.fechaDatos, null);
});

test('leerNubeCompras sends desde/hasta to /api/compras and reads the data date', async () => {
  cola = [
    json(200, COMPRA_FIXTURE, { 'X-Replica-Fecha': '2026-12-15T10:20:00.000Z' }),
    json(200, [], {}),
  ];
  const conRango = await leerNubeCompras({ desde: '2026-03-01', hasta: '2026-03-31' });
  assert.equal(llamadas[0].url, '/api/compras?desde=2026-03-01&hasta=2026-03-31');
  assert.deepEqual(conRango.datos, COMPRA_FIXTURE);
  assert.equal(conRango.fechaDatos, '2026-12-15T10:20:00.000Z');
  await leerNubeCompras();
  assert.equal(llamadas[1].url, '/api/compras');
});

test('leerNubePaginadoCompleto walks every page and keeps the first freshness date', async () => {
  const pedidas = [];
  const paginas = [
    { datos: { contenido: [{ id: 1 }, { id: 2 }], pagina: 0, tamano: 100, total: 3, totalPaginas: 2 }, fechaDatos: '2026-12-15T10:20:00.000Z' },
    { datos: { contenido: [{ id: 3 }], pagina: 1, tamano: 100, total: 3, totalPaginas: 2 }, fechaDatos: '2026-12-15T10:21:00.000Z' },
  ];
  const leer = async (pagina, tamano) => {
    pedidas.push([pagina, tamano]);
    return paginas[pagina];
  };
  const r = await leerNubePaginadoCompleto(leer);
  assert.deepEqual(r.datos, [{ id: 1 }, { id: 2 }, { id: 3 }]);
  assert.equal(r.fechaDatos, '2026-12-15T10:20:00.000Z');
  assert.deepEqual(pedidas, [[0, TAMANO_PAGINA_NUBE], [1, TAMANO_PAGINA_NUBE]]);
});

test('leerNubePaginadoCompleto stops with a Spanish message when the safety cap is exceeded', async () => {
  let llamadasLeer = 0;
  const leer = async () => {
    llamadasLeer += 1;
    return { datos: { contenido: [], pagina: 0, tamano: 100, total: 300, totalPaginas: 3 }, fechaDatos: null };
  };
  await assert.rejects(
    leerNubePaginadoCompleto(leer, { maxPaginas: 2 }),
    (e) => e instanceof ErrorApi && e.message === MENSAJE_REPORTE_DEMASIADO_GRANDE,
  );
  assert.equal(llamadasLeer, 1, 'does not fetch more pages after exceeding the cap');
});

test('PRESERVE: the generic helpers keep their method and body behavior', async () => {
  cola = [json(200, { ok: 1 }), json(200, { ok: 2 })];
  assert.deepEqual(await post('/api/proveedores', { nombre: 'A' }), { ok: 1 });
  assert.deepEqual(await get('/api/proveedores'), { ok: 2 });
  assert.equal(llamadas[0].opciones.method, 'POST');
  assert.equal(llamadas[1].opciones.method, 'GET');
  assert.equal(llamadas[1].opciones.body, undefined);
});
