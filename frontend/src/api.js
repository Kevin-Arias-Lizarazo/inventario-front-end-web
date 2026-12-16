import { clearAccessToken, csrfToken, getAccessToken, setAccessToken, setCsrfToken } from './auth/token.js';

const RUTAS_SIN_CSRF = new Set(['/api/auth/login', '/api/auth/cambiar-contrasena-usuario', '/api/instalacion/completar']);

export const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique que la aplicación esté encendida y su conexión de red, e intente de nuevo.';
export const MENSAJE_SESION_EXPIRADA = 'Su sesión expiró. Inicie sesión de nuevo para continuar.';

/** Error thrown by every API helper: Spanish message plus HTTP status and support code when known. */
export class ErrorApi extends Error {
  constructor(mensaje, { estado = 0, requestId = null } = {}) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
    this.requestId = requestId;
  }
}

/** fetch() that turns network failures (server off, proxy down, Wi-Fi lost) into a Spanish error. */
async function fetchSeguro(path, opciones) {
  try {
    return await fetch(path, opciones);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ErrorApi(MENSAJE_SIN_CONEXION);
  }
}

/** Builds the error for a non-2xx response, keeping the API's {mensaje} when present. */
async function errorDeRespuesta(res, mensajePorDefecto) {
  let datos = null;
  try {
    datos = await res.json();
  } catch {
    /* proxy pages and empty bodies are not JSON */
  }
  const requestId = datos?.requestId || res.headers.get('X-Request-Id') || null;
  let mensaje = datos?.mensaje;
  if (!mensaje) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      mensaje = 'El servidor no está disponible en este momento. Espere un minuto e intente de nuevo.';
    } else if (res.status === 413) {
      mensaje = 'El archivo o los datos enviados son demasiado grandes.';
    } else {
      mensaje = mensajePorDefecto || `Error del servidor (HTTP ${res.status})`;
    }
  }
  if (res.status >= 500 && requestId) mensaje += ` (código de soporte: ${requestId})`;
  return new ErrorApi(mensaje, { estado: res.status, requestId });
}

function avisarSesionCerrada() {
  clearAccessToken();
  window.dispatchEvent(new CustomEvent('auth:cerrada', { detail: { motivo: 'expirada' } }));
}

/** Fetches a CSRF token when none is held yet (e.g. the server was down when the page loaded). */
async function asegurarCsrf() {
  if (csrfToken()) return;
  try {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    if (res.ok) setCsrfToken((await res.json()).token);
  } catch {
    /* the write itself will report the connection problem */
  }
}

let renovando = null;

/**
 * Renews the access token with the refresh cookie. Rejects with code 'no-sesion' only when the
 * server refused the session; a network failure rejects with ErrorApi so the user stays logged in.
 */
async function renovarSesion() {
  if (renovando) return renovando;
  renovando = (async () => {
    await asegurarCsrf();
    const res = await fetchSeguro('/api/auth/renovar', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-XSRF-TOKEN': csrfToken() || '' },
    });
    if (res.status === 401 || res.status === 403) throw new Error('no-sesion');
    if (!res.ok) throw await errorDeRespuesta(res);
    const d = await res.json();
    setAccessToken(d.accessToken);
    // The renewal also rotated the sse_token cookie: the live-update stream may reconnect now.
    window.dispatchEvent(new CustomEvent('auth:renovada'));
    return d.accessToken;
  })().finally(() => {
    renovando = null;
  });
  return renovando;
}

/** Runs `ejecutar`, renewing the session once on 401. Returns the final response. */
async function conRenovacion(path, ejecutar) {
  let res = await ejecutar();
  const esLogin = path.startsWith('/api/auth/login') || path.startsWith('/api/auth/recuperar-admin');
  if (res.status !== 401 || esLogin) return res;
  try {
    await renovarSesion();
  } catch (err) {
    if (err instanceof ErrorApi) throw err;
    avisarSesionCerrada();
    throw new ErrorApi(MENSAJE_SESION_EXPIRADA, { estado: 401 });
  }
  if (!getAccessToken()) return res;
  res = await ejecutar();
  return res;
}

async function pedir(path, opciones = {}) {
  const { cuerpo, encabezados, ...resto } = opciones;
  const headers = { ...(encabezados || {}) };
  const esFormData = cuerpo instanceof FormData;
  if (cuerpo !== undefined && !esFormData) {
    headers['Content-Type'] = 'application/json';
  }
  const metodo = resto.method || 'GET';
  const requiereCsrf = metodo !== 'GET' && !RUTAS_SIN_CSRF.has(path);
  if (requiereCsrf) await asegurarCsrf();
  const body = cuerpo === undefined || esFormData ? cuerpo : JSON.stringify(cuerpo);

  const ejecutar = () => {
    if (requiereCsrf) headers['X-XSRF-TOKEN'] = csrfToken() || '';
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return fetchSeguro(path, { ...resto, method: metodo, headers, body, credentials: 'include' });
  };

  const res = await conRenovacion(path, ejecutar);
  if (!res.ok) throw await errorDeRespuesta(res, 'Error del servidor');
  return res;
}

export async function peticion(path, opciones = {}) {
  const res = await pedir(path, opciones);
  if (res.status === 204) return null;
  const texto = await res.text();
  return texto ? JSON.parse(texto) : null;
}

export async function getConFrescura(path) {
  const res = await pedir(path);
  const fechaDatos = res.headers.get('X-Replica-Fecha') || res.headers.get('X-Replica-FechaDelDato') || null;
  if (res.status === 204) return { datos: null, fechaDatos };
  const texto = await res.text();
  return { datos: texto ? JSON.parse(texto) : null, fechaDatos };
}

export function get(path) {
  return peticion(path);
}

export function post(path, cuerpo) {
  return peticion(path, { method: 'POST', cuerpo });
}

export function patch(path, cuerpo) {
  return peticion(path, { method: 'PATCH', cuerpo });
}

export function put(path, cuerpo) {
  return peticion(path, { method: 'PUT', cuerpo });
}

export function del(path) {
  return peticion(path, { method: 'DELETE' });
}

export function leerConfiguracionNube() {
  return get('/api/sincronizacion/configuracion');
}

/** Saves the cloud URL, or clears it when given null; the API answers with the restart notice. */
export function guardarConfiguracionNube(nubeUrl) {
  return put('/api/sincronizacion/configuracion', { nubeUrl });
}

export function activarInstalacionNube(token, etiqueta) {
  return post('/api/activacion/instalacion', etiqueta ? { token, etiqueta } : { token });
}

export function leerPendientesNube() {
  return get('/api/sincronizacion/pendientes');
}

export function reanudarNube() {
  return post('/api/sincronizacion/reanudar');
}

export function reintentarNube() {
  return post('/api/sincronizacion/reintentar');
}

export const TAMANO_PAGINA_NUBE = 100;
export const MAX_PAGINAS_REPORTE_NUBE = 100;
export const MENSAJE_REPORTE_DEMASIADO_GRANDE =
  'El reporte tiene demasiados registros para generarse en el navegador. Reduzca el rango de fechas e intente de nuevo.';

function urlPaginadoNube(base, pagina, tamano) {
  const q = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) });
  return `${base}/paginado?${q}`;
}

export function leerNubeHerramientasPaginado(pagina = 0, tamano = TAMANO_PAGINA_NUBE) {
  return getConFrescura(urlPaginadoNube('/api/herramientas', pagina, tamano));
}

export function leerNubeMaterialesPaginado(pagina = 0, tamano = TAMANO_PAGINA_NUBE) {
  return getConFrescura(urlPaginadoNube('/api/materiales', pagina, tamano));
}

export function leerNubeConsumiblesPaginado(pagina = 0, tamano = TAMANO_PAGINA_NUBE) {
  return getConFrescura(urlPaginadoNube('/api/consumibles', pagina, tamano));
}

export function leerNubeEppPaginado(pagina = 0, tamano = TAMANO_PAGINA_NUBE) {
  return getConFrescura(urlPaginadoNube('/api/epp', pagina, tamano));
}

export function leerNubeCompras({ desde, hasta } = {}) {
  const q = new URLSearchParams();
  if (desde) q.set('desde', desde);
  if (hasta) q.set('hasta', hasta);
  const consulta = q.toString();
  return getConFrescura(`/api/compras${consulta ? `?${consulta}` : ''}`);
}

export function leerNubeAlertasReposicion() {
  return getConFrescura('/api/alertas/reposicion');
}

/** Fetches every page of a cloud listing; refuses oversized reports before walking them. */
export async function leerNubePaginadoCompleto(leerPagina, { maxPaginas = MAX_PAGINAS_REPORTE_NUBE } = {}) {
  const primera = await leerPagina(0, TAMANO_PAGINA_NUBE);
  const totalPaginas = Number(primera.datos?.totalPaginas) || 0;
  if (totalPaginas > maxPaginas) throw new ErrorApi(MENSAJE_REPORTE_DEMASIADO_GRANDE);
  const filas = [...(primera.datos?.contenido ?? [])];
  for (let pagina = 1; pagina < totalPaginas; pagina++) {
    const siguiente = await leerPagina(pagina, TAMANO_PAGINA_NUBE);
    filas.push(...(siguiente.datos?.contenido ?? []));
  }
  return { datos: filas, fechaDatos: primera.fechaDatos };
}

export async function subirArchivo(archivo) {
  const fd = new FormData();
  fd.append('archivo', archivo);
  const res = await peticion('/api/archivos', { method: 'POST', cuerpo: fd });
  return res.url;
}

export async function descargar(path, { metodo = 'GET', nombreArchivo } = {}) {
  if (metodo !== 'GET') await asegurarCsrf();
  const ejecutar = () => {
    const token = getAccessToken();
    return fetchSeguro(path, {
      method: metodo,
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(metodo !== 'GET' ? { 'X-XSRF-TOKEN': csrfToken() || '' } : {}),
      },
    });
  };
  const res = await conRenovacion(path, ejecutar);
  if (!res.ok) throw await errorDeRespuesta(res, 'No se pudo descargar el archivo');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreDeDescarga(res, path, nombreArchivo);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function descargarBlob(blob, nombreArchivo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function nombreDeDescarga(res, path, nombreArchivo) {
  if (nombreArchivo) return nombreArchivo;
  const disposicion = res.headers.get('Content-Disposition');
  if (disposicion) {
    const conEstrella = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposicion);
    if (conEstrella) {
      try {
        return decodeURIComponent(conEstrella[1]);
      } catch {
        /* fall through to the plain filename */
      }
    }
    const plano = /filename="?([^";]+)"?/i.exec(disposicion);
    if (plano) return plano[1];
  }
  return path.split('/').pop().split('?')[0] || 'descarga';
}

export function hoy() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function primerDiaMes() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${m}-01`;
}

export function ahora() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function firmaAArchivo(dataUrl) {
  return fetch(dataUrl)
    .then((r) => r.blob())
    .then((blob) => new File([blob], 'firma.png', { type: 'image/png' }));
}