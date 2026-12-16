import { useState } from 'react';
import {
  descargar,
  descargarBlob,
  hoy,
  primerDiaMes,
  leerNubeAlertasReposicion,
  leerNubeCompras,
  leerNubeConsumiblesPaginado,
  leerNubeEppPaginado,
  leerNubeHerramientasPaginado,
  leerNubeMaterialesPaginado,
  leerNubePaginadoCompleto,
} from '../api';
import { avisar } from '../components/dialogos-api';
import {
  alertasReposicion,
  facturas,
  generar,
  inventario,
  nombreArchivoReporte,
  valor,
} from '../reportes/pdf';

const REPORTES = [
  { id: 'inventario', archivo: 'inventario', etiqueta: 'Inventario completo', url: () => '/api/reportes/inventario.pdf' },
  { id: 'valor', archivo: 'valor-inventario', etiqueta: 'Valor del inventario', url: () => '/api/reportes/valor-inventario.pdf' },
  { id: 'alertas', archivo: 'alertas-reposicion', etiqueta: 'Alertas de reposición', url: () => '/api/reportes/alertas-reposicion.pdf' },
  { id: 'facturas', archivo: 'facturas', etiqueta: 'Compras / facturas (rango)', url: (d, h) => {
    const q = new URLSearchParams(); if (d) q.set('desde', d); if (h) q.set('hasta', h);
    return `/api/reportes/facturas.pdf?${q}`;
  }},
];

let pdfMakePromesa = null;

function cargarPdfMake() {
  if (!pdfMakePromesa) {
    pdfMakePromesa = (async () => {
      const [moduloPdf, moduloFuentes] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('pdfmake/build/vfs_fonts'),
      ]);
      const pdfMake = moduloPdf.default || moduloPdf;
      const vfs = moduloFuentes.default || moduloFuentes;
      if (typeof pdfMake.addVirtualFileSystem === 'function') pdfMake.addVirtualFileSystem(vfs);
      else pdfMake.vfs = vfs;
      return pdfMake;
    })().catch((err) => {
      pdfMakePromesa = null;
      throw err;
    });
  }
  return pdfMakePromesa;
}

async function cargarInventarioNube() {
  const [herramientas, materiales, consumibles, epp] = await Promise.all([
    leerNubePaginadoCompleto(leerNubeHerramientasPaginado),
    leerNubePaginadoCompleto(leerNubeMaterialesPaginado),
    leerNubePaginadoCompleto(leerNubeConsumiblesPaginado),
    leerNubePaginadoCompleto(leerNubeEppPaginado),
  ]);
  return {
    datos: {
      herramientas: herramientas.datos,
      materiales: materiales.datos,
      consumibles: consumibles.datos,
      epp: epp.datos,
    },
    fechaDatos: herramientas.fechaDatos || materiales.fechaDatos || consumibles.fechaDatos || epp.fechaDatos,
  };
}

async function generarReporteNube(id, rango) {
  let docDef;
  let fechaDatos;
  if (id === 'inventario' || id === 'valor') {
    const fuentes = await cargarInventarioNube();
    fechaDatos = fuentes.fechaDatos;
    docDef = id === 'inventario'
      ? inventario({ datos: fuentes.datos, fechaDatos })
      : valor({ datos: fuentes.datos, fechaDatos });
  } else if (id === 'alertas') {
    const res = await leerNubeAlertasReposicion();
    fechaDatos = res.fechaDatos;
    docDef = alertasReposicion({ datos: res.datos, fechaDatos });
  } else {
    const res = await leerNubeCompras(rango);
    fechaDatos = res.fechaDatos;
    docDef = facturas({ datos: res.datos, fechaDatos, ...rango });
  }
  const pdfMake = await cargarPdfMake();
  const blob = await generar(pdfMake, docDef);
  return { blob, fechaDatos };
}

export default function Reportes({ modoNube = false }) {
  const [desde, setDesde] = useState(primerDiaMes);
  const [hasta, setHasta] = useState(hoy());
  const [generando, setGenerando] = useState(null);

  async function bajar(r) {
    try {
      await descargar(r.url(desde, hasta));
    } catch (err) {
      avisar(err.message);
    }
  }

  async function bajarNube(r) {
    setGenerando(r.id);
    try {
      const { blob, fechaDatos } = await generarReporteNube(r.id, { desde, hasta });
      descargarBlob(blob, nombreArchivoReporte(r.archivo, fechaDatos));
    } catch (err) {
      avisar(err.message);
    } finally {
      setGenerando(null);
    }
  }

  return (
    <section>
      <div className="pagina-cabecera"><h2>Reportes PDF</h2></div>
      <div className="filtros" style={{ marginBottom: '1rem' }}>
        <label>Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        {modoNube && <span className="texto-ayuda">El rango de fechas solo aplica a facturas.</span>}
      </div>
      <div className="panel-valor">
        {REPORTES.map((r) => (
          <div className="valor-item" key={r.id}>
            <span>{r.etiqueta}</span>
            <button
              type="button"
              className="btn btn-primario"
              onClick={() => (modoNube ? bajarNube(r) : bajar(r))}
              disabled={modoNube && generando === r.id}
            >
              {modoNube && generando === r.id ? 'Generando…' : 'Descargar PDF'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
