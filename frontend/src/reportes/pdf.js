// PDF report engine (client-side, no DOM): turns the cloud JSON payloads into pdfmake document
// definitions. Money arrives in integer cents and is formatted with the shared formato.js helpers.
import { fmtFecha, fmtFechaHora, fmtMoneda, fmtNumero } from '../formato.js';

const CATEGORIAS = [
  { clave: 'herramientas', etiqueta: 'Herramientas', existencias: (p) => p.cantidadTotal ?? 0 },
  { clave: 'materiales', etiqueta: 'Materiales', existencias: (p) => p.stock ?? 0 },
  { clave: 'consumibles', etiqueta: 'Consumibles', existencias: (p) => p.stock ?? 0 },
  { clave: 'epp', etiqueta: 'EPP', existencias: (p) => p.stock ?? 0 },
];

const COLUMNAS_INVENTARIO = ['Nombre', 'Marca', 'Stock', 'Costo', 'Valor'];
const COLUMNAS_VALOR = ['Nombre', 'Stock', 'Costo unit.', 'Valor'];
const COLUMNAS_ALERTAS = ['Tipo', 'Producto', 'Marca', 'Stock', 'Mínimo'];
const COLUMNAS_FACTURA = ['Tipo', 'Descripción', 'Cantidad', 'Costo unit.', 'Subtotal'];

const listas = (datos = {}) => CATEGORIAS.map((categoria) => ({
  ...categoria,
  filas: Array.isArray(datos?.[categoria.clave]) ? datos[categoria.clave] : [],
}));

/** Integer cents of stock × cost; null when the product has no cost. */
export function valorarCentavos(existencias, costoCentavos) {
  if (costoCentavos === null || costoCentavos === undefined) return null;
  return Math.round((Number(existencias) || 0) * Number(costoCentavos));
}

const monto = (centavos) => (centavos === null || centavos === undefined ? '' : fmtMoneda(centavos));
const fechaDatosTexto = (fechaDatos) => (fechaDatos ? fmtFechaHora(fechaDatos) : 'sin fecha de réplica');

function encabezado(titulo, fechaDatos, subtitulo) {
  const bloque = [
    { text: titulo, fontSize: 14, bold: true, alignment: 'center', margin: [0, 0, 0, 4] },
    { text: `Fecha de los datos: ${fechaDatosTexto(fechaDatos)}`, fontSize: 9, alignment: 'center', margin: [0, 0, 0, 12] },
  ];
  if (subtitulo) bloque.push({ text: subtitulo, fontSize: 9, alignment: 'center', margin: [0, -8, 0, 12] });
  return bloque;
}

function documento(titulo, fechaDatos, contenido, subtitulo) {
  return {
    info: { title: titulo },
    pageOrientation: 'landscape',
    pageMargins: [24, 24, 24, 24],
    defaultStyle: { fontSize: 8 },
    content: [...encabezado(titulo, fechaDatos, subtitulo), ...contenido],
  };
}

function seccion(texto) {
  return { text: texto, bold: true, fontSize: 10, margin: [0, 6, 0, 4] };
}

function tabla(columnas, filas) {
  return {
    table: {
      headerRows: 1,
      widths: columnas.map(() => '*'),
      body: [
        columnas.map((columna) => ({ text: columna, bold: true, fillColor: '#e5e7eb' })),
        ...filas.map((fila) => fila.map((valor) => ({ text: valor === null || valor === undefined ? '' : String(valor) }))),
      ],
    },
    layout: 'lightHorizontalLines',
    margin: [0, 0, 0, 10],
  };
}

export function inventario({ datos, fechaDatos } = {}) {
  const contenido = listas(datos).flatMap(({ etiqueta, existencias, filas }) => [
    seccion(etiqueta),
    tabla(COLUMNAS_INVENTARIO, filas.map((p) => {
      const stock = existencias(p);
      return [p.nombre ?? '', p.marca ?? '', fmtNumero(stock), monto(p.ultimoCosto), monto(valorarCentavos(stock, p.ultimoCosto))];
    })),
  ]);
  return documento('Inventario', fechaDatos, contenido);
}

export function valor({ datos, fechaDatos } = {}) {
  let total = 0;
  const contenido = [];
  for (const { etiqueta, existencias, filas } of listas(datos)) {
    let subtotal = 0;
    const cuerpo = filas.map((p) => {
      const stock = existencias(p);
      const valorCentavos = valorarCentavos(stock, p.ultimoCosto);
      if (valorCentavos !== null) subtotal += valorCentavos;
      return [p.nombre ?? '', fmtNumero(stock), monto(p.ultimoCosto), valorCentavos === null ? '' : fmtMoneda(valorCentavos)];
    });
    total += subtotal;
    contenido.push(seccion(etiqueta));
    contenido.push(tabla(COLUMNAS_VALOR, cuerpo));
    contenido.push({ text: `Subtotal ${etiqueta}: ${fmtMoneda(subtotal)}`, alignment: 'right', margin: [0, -6, 0, 10] });
  }
  contenido.push({ text: `Total general: ${fmtMoneda(total)}`, bold: true, alignment: 'right', margin: [0, 4, 0, 0] });
  return documento('Valor del inventario', fechaDatos, contenido);
}

export function alertasReposicion({ datos, fechaDatos } = {}) {
  const alertas = Array.isArray(datos) ? datos : [];
  if (alertas.length === 0) {
    return documento('Alertas de reposición', fechaDatos, [{ text: 'No hay alertas de reposición.', italics: true }]);
  }
  const filas = alertas.map((a) => [
    a.tipo ?? '', a.nombre ?? '', a.marca ?? '', fmtNumero(a.stock), fmtNumero(a.stockMinimo),
  ]);
  return documento('Alertas de reposición', fechaDatos, [tabla(COLUMNAS_ALERTAS, filas)]);
}

function enRango(fecha, desde, hasta) {
  if (!fecha) return false;
  const d = typeof desde === 'string' ? desde.trim() : '';
  const h = typeof hasta === 'string' ? hasta.trim() : '';
  if (d && fecha < d) return false;
  if (h && fecha > h) return false;
  return true;
}

export function facturas({ datos, fechaDatos, desde, hasta } = {}) {
  const compras = (Array.isArray(datos) ? datos : []).filter((c) => enRango(c.fecha, desde, hasta));
  const rango = desde || hasta
    ? `Rango: ${desde ? fmtFecha(desde) : 'sin límite'} a ${hasta ? fmtFecha(hasta) : 'sin límite'}`
    : null;
  if (compras.length === 0) {
    return documento('Facturas', fechaDatos, [{ text: 'No hay facturas en el rango seleccionado.', italics: true }], rango);
  }
  const contenido = compras.flatMap((compra) => {
    const proveedor = compra.proveedor?.nombre || 'Sin proveedor';
    const numero = compra.numeroFactura || '(sin número)';
    const lineas = (Array.isArray(compra.lineas) ? compra.lineas : []).map((linea) => [
      linea.tipo ?? '',
      linea.producto?.nombre || linea.descripcion || '',
      fmtNumero(linea.cantidad),
      monto(linea.costoUnitario),
      monto(linea.subtotal),
    ]);
    return [
      seccion(`Factura ${numero} · ${fmtFecha(compra.fecha)} · ${proveedor}`),
      tabla(COLUMNAS_FACTURA, lineas),
      {
        text: `Total: ${monto(compra.total)} · Pagado: ${monto(compra.pagado)} · Saldo: ${monto(compra.saldo)} · Estado de pago: ${compra.estadoPago ?? ''}`,
        alignment: 'right',
        margin: [0, -6, 0, 12],
      },
    ];
  });
  return documento('Facturas', fechaDatos, contenido, rango);
}

export function nombreArchivoReporte(nombre, fechaDatos) {
  const fecha = typeof fechaDatos === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fechaDatos)
    ? fechaDatos.slice(0, 10)
    : fechaLocal();
  return `${nombre}-${fecha}.pdf`;
}

function fechaLocal() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/** Thin wrapper around pdfmake: resolves the generated Blob (browser) or Buffer (Node). */
export function generar(pdfMake, docDef) {
  return new Promise((resolve, reject) => {
    try {
      const pdf = pdfMake.createPdf(docDef);
      if (typeof pdf.getBlob === 'function') {
        pdf.getBlob((blob) => resolve(blob));
      } else if (typeof pdf.getBuffer === 'function') {
        pdf.getBuffer((buffer) => resolve(buffer));
      } else {
        reject(new Error('La librería PDF no permite generar el documento.'));
      }
    } catch (err) {
      reject(err);
    }
  });
}
