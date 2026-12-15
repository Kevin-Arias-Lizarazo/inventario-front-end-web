import { useCallback, useEffect, useState } from 'react';
import {
  activarInstalacionNube,
  guardarConfiguracionNube,
  leerConfiguracionNube,
  leerPendientesNube,
  reanudarNube,
  reintentarNube,
} from '../api';
import { useAuth } from '../auth/auth-contexto';
import { Cargando } from '../components/ui';
import { confirmar } from '../components/dialogos-api';
import { fmtFechaHora } from '../formato';

const ORIGEN = {
  entorno: 'Variable de entorno NUBE_URL',
  archivo: 'Guardada desde esta pantalla',
  nada: 'Sin configurar',
};

const ESTADO_EMISOR = { activo: 'Activo', esperando: 'Esperando', pausado: 'Pausado' };

const MENSAJE_REINICIO = 'Se guardó la URL de la nube. Reinicie el servidor local para aplicarla';

/** Age in days/hours/minutes; the API already sends it in seconds. */
function fmtAntiguedad(segundos) {
  if (segundos === null || segundos === undefined) return '—';
  const d = Math.floor(segundos / 86400);
  const h = Math.floor((segundos % 86400) / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

/** Result notice of an action: Spanish message that stays on screen. */
function Aviso({ aviso }) {
  if (!aviso) return null;
  const esError = aviso.tipo === 'error';
  return (
    <p className={esError ? 'texto-error' : 'texto-aviso'} role={esError ? 'alert' : 'status'}>
      {aviso.texto}
    </p>
  );
}

function SeccionUrlNube({ config, error, onRecargar }) {
  if (error && !config) {
    return (
      <p className="texto-error" role="alert">
        No se pudo leer la configuración de la nube: {error}{' '}
        <button type="button" className="btn-enlace" onClick={onRecargar}>Reintentar</button>
      </p>
    );
  }
  if (!config) return <Cargando texto="Leyendo la configuración de la nube…" />;

  return (
    <div>
      {error && (
        <p className="texto-error" role="alert">
          No se pudo actualizar la configuración de la nube: {error}{' '}
          <button type="button" className="btn-enlace" onClick={onRecargar}>Reintentar</button>
        </p>
      )}
      {config.nubeUrlOrigen === 'entorno' && (
        <p className="alerta" role="status">
          La variable de entorno NUBE_URL tiene prioridad: mientras esté definida, la URL guardada aquí no se
          aplica en el servidor.
        </p>
      )}
      {config.reinicioRequerido && (
        <p className="texto-aviso" role="status">
          Hay un cambio guardado que aún no se aplica. Reinicie el servidor local para usarlo.
        </p>
      )}
      <dl className="estado-sistema">
        <div><dt>URL efectiva</dt><dd>{config.nubeUrl || 'Sin configurar'}</dd></div>
        <div><dt>Origen</dt><dd>{ORIGEN[config.nubeUrlOrigen] || config.nubeUrlOrigen}</dd></div>
      </dl>
      <FormularioUrl urlInicial={config.nubeUrl} onRecargar={onRecargar} />
    </div>
  );
}

/** Mounted only once the configuration is loaded, so it never overwrites what the operator typed. */
function FormularioUrl({ urlInicial, onRecargar }) {
  const [texto, setTexto] = useState(urlInicial || '');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    setAviso(null);
    setGuardando(true);
    try {
      const url = texto.trim();
      const respuesta = await guardarConfiguracionNube(url === '' ? null : url);
      setAviso({ tipo: 'ok', texto: respuesta?.mensaje || MENSAJE_REINICIO });
      await onRecargar();
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="form" onSubmit={guardar}>
      <div className="campo">
        <label htmlFor="nube-url">URL de la nube (dominio y puerto)</label>
        <input
          id="nube-url"
          type="text"
          inputMode="url"
          placeholder="https://mi-nube.ejemplo.com:8443"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          autoComplete="off"
        />
      </div>
      <p className="texto-aviso">
        Deje el campo vacío y guarde para borrar la URL guardada. El cambio se aplica al reiniciar el
        servidor local.
      </p>
      <Aviso aviso={aviso} />
      <button type="submit" className="btn btn-primario" disabled={guardando}>
        {guardando ? 'Guardando…' : 'Guardar URL'}
      </button>
    </form>
  );
}

function SeccionActivacion({ onActivada }) {
  const [token, setToken] = useState('');
  const [etiqueta, setEtiqueta] = useState('');
  const [activando, setActivando] = useState(false);
  const [aviso, setAviso] = useState(null);

  async function activar(e) {
    e.preventDefault();
    setAviso(null);
    const valor = token.trim();
    if (!valor) {
      setAviso({ tipo: 'error', texto: 'El token de activación es obligatorio' });
      return;
    }
    setActivando(true);
    try {
      const respuesta = await activarInstalacionNube(valor, etiqueta.trim() || undefined);
      setToken('');
      setEtiqueta('');
      setAviso({
        tipo: 'ok',
        texto: `Instalación activada (${respuesta.instalacionId}). Se encoló la carga inicial de los datos; el resumen de pendientes la refleja.`,
      });
      await onActivada();
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.message });
    } finally {
      setActivando(false);
    }
  }

  return (
    <form className="form" onSubmit={activar}>
      <div className="campo">
        <label htmlFor="nube-token">Token de activación</label>
        <input
          id="nube-token"
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoComplete="off"
          aria-describedby="nube-token-ayuda"
        />
        <p className="texto-aviso" id="nube-token-ayuda">
          Cópielo de la administración de la nube y péguelo aquí; no se vuelve a mostrar.
        </p>
      </div>
      <div className="campo">
        <label htmlFor="nube-etiqueta">Etiqueta del equipo (opcional)</label>
        <input
          id="nube-etiqueta"
          type="text"
          placeholder="Mostrador principal"
          value={etiqueta}
          onChange={(e) => setEtiqueta(e.target.value)}
          autoComplete="off"
        />
      </div>
      <Aviso aviso={aviso} />
      <button type="submit" className="btn btn-primario" disabled={activando}>
        {activando ? 'Activando…' : 'Activar instalación'}
      </button>
    </form>
  );
}

function SeccionPendientes({ resumen, error, esAdmin, ocupado, onRecargar, onAccion, aviso }) {
  if (error) {
    return (
      <p className="texto-error" role="alert">
        No se pudo leer el resumen de pendientes: {error}{' '}
        <button type="button" className="btn-enlace" onClick={onRecargar}>Reintentar</button>
      </p>
    );
  }
  if (!resumen) return <Cargando texto="Leyendo los pendientes de la nube…" />;
  const { emisor } = resumen;

  return (
    <div>
      <dl className="estado-sistema">
        <div><dt>Cambios pendientes</dt><dd>{resumen.pendientes}</dd></div>
        <div>
          <dt>Más antiguo</dt>
          <dd>
            {resumen.masAntiguoEn
              ? `${fmtFechaHora(resumen.masAntiguoEn)} (hace ${fmtAntiguedad(resumen.antiguedadMasAntiguaSeg)})`
              : 'Ninguno'}
          </dd>
        </div>
        <div><dt>Estado del emisor</dt><dd>{ESTADO_EMISOR[emisor.estado] || emisor.estado}</dd></div>
        {emisor.pausado && <div><dt>Motivo de la pausa</dt><dd>{emisor.motivo || 'Sin detalle'}</dd></div>}
        {emisor.reintentarHasta && (
          <div><dt>Reintento programado</dt><dd>{fmtFechaHora(emisor.reintentarHasta)}</dd></div>
        )}
        <div>
          <dt>Aviso pendiente a soporte</dt>
          <dd>{emisor.notificacionPendiente ? 'Sí, el emisor informó un problema' : 'No'}</dd>
        </div>
      </dl>
      {resumen.recomendacion && (
        <p className="texto-aviso" role="status">{resumen.recomendacion}</p>
      )}
      <Aviso aviso={aviso} />
      <div className="acciones" aria-busy={ocupado !== null}>
        <button type="button" className="btn btn-borde" onClick={onRecargar} disabled={ocupado !== null}>
          Actualizar estado
        </button>
        {esAdmin && (
          <>
            <button
              type="button"
              className="btn btn-primario"
              onClick={() => onAccion('reanudar')}
              disabled={ocupado !== null}
            >
              {ocupado === 'reanudar' ? 'Reanudando…' : 'Reanudar envío'}
            </button>
            <button
              type="button"
              className="btn btn-borde"
              onClick={() => onAccion('reintentar')}
              disabled={ocupado !== null}
            >
              {ocupado === 'reintentar' ? 'Reintentando…' : 'Reintentar ahora'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function Nube() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.nivel === 'ADMIN';
  const puedeVer = esAdmin || usuario?.nivel === 'SUPERVISOR';

  const [config, setConfig] = useState(null);
  const [errorConfig, setErrorConfig] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [errorPendientes, setErrorPendientes] = useState(null);
  const [ocupado, setOcupado] = useState(null);
  const [avisoPendientes, setAvisoPendientes] = useState(null);

  // Configuration is ADMIN-only; the pending summary is read by ADMIN and SUPERVISOR.
  const cargarConfiguracion = useCallback(async () => {
    setErrorConfig(null);
    try {
      setConfig(await leerConfiguracionNube());
    } catch (err) {
      setErrorConfig(err.message);
    }
  }, []);

  const cargarPendientes = useCallback(async () => {
    setErrorPendientes(null);
    try {
      setResumen(await leerPendientesNube());
    } catch (err) {
      setErrorPendientes(err.message);
    }
  }, []);

  useEffect(() => {
    if (esAdmin) cargarConfiguracion();
  }, [esAdmin, cargarConfiguracion]);

  useEffect(() => {
    if (puedeVer) cargarPendientes();
  }, [puedeVer, cargarPendientes]);

  async function accionEmisor(tipo) {
    const pregunta = tipo === 'reanudar'
      ? '¿Reanudar el envío de cambios a la nube? Se volverá a validar con la nube en el siguiente ciclo.'
      : '¿Reintentar ahora el envío de cambios a la nube?';
    if (!(await confirmar(pregunta))) return;
    setAvisoPendientes(null);
    setOcupado(tipo);
    try {
      const nuevo = tipo === 'reanudar' ? await reanudarNube() : await reintentarNube();
      setResumen(nuevo);
      setAvisoPendientes({
        tipo: 'ok',
        texto: tipo === 'reanudar' ? 'Se reanudó el envío a la nube.' : 'Se solicitó un reintento del envío.',
      });
    } catch (err) {
      setAvisoPendientes({ tipo: 'error', texto: err.message });
    } finally {
      setOcupado(null);
    }
  }

  const cabecera = <div className="pagina-cabecera"><h2>Conexión con la nube</h2></div>;

  if (!puedeVer) {
    return (
      <section>
        {cabecera}
        <p className="texto-aviso" role="alert">
          Esta sección es para usuarios de nivel Supervisor o Admin.
        </p>
      </section>
    );
  }

  return (
    <section>
      {cabecera}

      {esAdmin ? (
        <>
          <h3>URL de la nube</h3>
          <SeccionUrlNube config={config} error={errorConfig} onRecargar={cargarConfiguracion} />

          <h3>Activación de la instalación</h3>
          <p className="texto-aviso">
            La activación conecta esta instalación con la nube y encola la carga inicial de los datos desde
            el primer cambio.
          </p>
          <SeccionActivacion onActivada={cargarPendientes} />
        </>
      ) : (
        <p className="texto-aviso">
          La URL de la nube y la activación de la instalación las administra un usuario Admin.
        </p>
      )}

      <h3>Cambios pendientes de envío</h3>
      <SeccionPendientes
        resumen={resumen}
        error={errorPendientes}
        esAdmin={esAdmin}
        ocupado={ocupado}
        onRecargar={cargarPendientes}
        onAccion={accionEmisor}
        aviso={avisoPendientes}
      />
    </section>
  );
}
