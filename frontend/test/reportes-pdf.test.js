// Pure report engine (src/reportes/pdf.js): builds pdfmake document definitions from the cloud JSON
// payloads. Runs on Node's test runner: `npm test` (no browser, no pdfmake import).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  inventario, valor, alertasReposicion, facturas, generar, nombreArchivoReporte,
} from '../src/reportes/pdf.js';
import { fmtFechaHora, fmtMoneda, fmtNumero } from '../src/formato.js';

const FECHA_DATOS = '2026-12-15T10:20:00.000Z';

const HERRAMIENTAS = [
  {
    id: 1, nombre: 'Taladro', marca: 'Bosch', codigo: 'H-1', cantidadTotal: 10,
    cantidadAsignada: 2, cantidadDisponible: 8, ultimoCosto: 1250075, stockMinimo: 9,
  },
  { id: 2, nombre: 'Martillo', marca: 'Stanley', codigo: 'H-2', cantidadTotal: 3, ultimoCosto: null, stockMinimo: null },
];
const MATERIALES = [
  { id: 1, nombre: 'Cemento', marca: 'Argos', unidad: 'saco', stock: 5, ultimoCosto: 3000, stockMinimo: 10 },
];
const CONSUMIBLES = [
  { id: 1, codigo: 'C-1', nombre: 'Lija', marca: '3M', unidad: 'pliego', stock: 1.5, ultimoCosto: 150, stockMinimo: 2 },
];
const EPP = [
  { id: 1, nombre: 'Casco', marca: 'Arseg', stock: 4, ultimoCosto: 45000, stockMinimo: 2 },
];
const DATOS = { herramientas: HERRAMIENTAS, materiales: MATERIALES, consumibles: CONSUMIBLES, epp: EPP };

const COMPRAS = [
  {
    id: 1,
    proveedor: { id: 1, nombre: 'Ferretería Sur', telefono: '555', correo: null, direccion: null },
    numeroFactura: 'F-100',
    fecha: '2026-03-05',
    lineas: [
      { id: 10, tipo: 'HERRAMIENTA', productoId: 3, producto: { id: 3, nombre: 'Taladro' }, descripcion: null, cantidad: 2, costoUnitario: 625000, subtotal: 1250000 },
      { id: 11, tipo: 'EPP', productoId: 99, producto: null, descripcion: 'casco', cantidad: 1, costoUnitario: 75, subtotal: 75 },
    ],
    total: 1250075,
    pagado: 50000,
    saldo: 1200075,
    estadoPago: 'PARCIAL',
  },
  {
    id: 2,
    proveedor: null,
    numeroFactura: 'F-200',
    fecha: '2026-04-01',
    lineas: [],
    total: 1000,
    pagado: 1000,
    saldo: 0,
    estadoPago: 'PAGADA',
  },
  {
    id: 3,
    proveedor: { id: 2, nombre: 'Aceros Norte' },
    numeroFactura: 'F-300',
    fecha: '2026-03-31',
    lineas: [],
    total: null,
    pagado: 0,
    saldo: 0,
    estadoPago: 'SIN_PRECIO',
  },
];

/** Collect every visible text of a pdfmake node. */
function textos(nodo) {
  if (nodo === null || nodo === undefined) return [];
  if (typeof nodo === 'string' || typeof nodo === 'number') return [String(nodo)];
  if (Array.isArray(nodo)) return nodo.flatMap(textos);
  const salida = [];
  if (nodo.text !== undefined) salida.push(...textos(nodo.text));
  if (nodo.table?.body) salida.push(...textos(nodo.table.body));
  if (nodo.stack) salida.push(...textos(nodo.stack));
  if (nodo.columns) salida.push(...textos(nodo.columns));
  if (nodo.content) salida.push(...textos(nodo.content));
  return salida;
}

/** Every pdfmake table in the document, in order. */
function tablas(nodo) {
  if (nodo === null || nodo === undefined) return [];
  if (Array.isArray(nodo)) return nodo.flatMap(tablas);
  if (typeof nodo !== 'object') return [];
  const propias = nodo.table?.body ? [nodo.table] : [];
  return [
    ...propias,
    ...tablas(nodo.stack),
    ...tablas(nodo.columns),
    ...tablas(nodo.content),
  ];
}

const celdas = (fila) => fila.map((c) => (typeof c === 'object' && c !== null ? c.text : c));

test('inventario: one landscape document with the replica data date and four paginated category tables', () => {
  const doc = inventario({ datos: DATOS, fechaDatos: FECHA_DATOS });
  assert.equal(doc.pageOrientation, 'landscape');
  const todo = textos(doc);
  assert.ok(todo.includes('Inventario'));
  assert.ok(todo.includes(`Fecha de los datos: ${fmtFechaHora(FECHA_DATOS)}`));
  for (const categoria of ['Herramientas', 'Materiales', 'Consumibles', 'EPP']) {
    assert.ok(todo.includes(categoria), `falta la categoría ${categoria}`);
  }
  for (const nombre of ['Taladro', 'Martillo', 'Cemento', 'Lija', 'Casco']) {
    assert.ok(todo.includes(nombre), `falta el producto ${nombre}`);
  }
  assert.ok(todo.includes(fmtMoneda(1250075)));
  assert.ok(todo.includes(fmtMoneda(12500750)));
  assert.ok(todo.includes(fmtMoneda(15000)));
  assert.ok(todo.includes(fmtMoneda(225)));
  assert.ok(todo.includes(fmtMoneda(180000)));
  assert.ok(todo.includes(fmtNumero(1.5)));

  const todas = tablas(doc);
  assert.equal(todas.length, 4);
  for (const t of todas) {
    assert.equal(t.headerRows, 1, 'the header row must repeat on every page');
  }
  const filaMartillo = todas[0].body.map(celdas).find((f) => f[0] === 'Martillo');
  assert.deepEqual(filaMartillo, ['Martillo', 'Stanley', String(3), '', '']);
});

test('valor: multiplies stock by cost in integer cents, with per-category subtotals and grand total', () => {
  const doc = valor({ datos: DATOS, fechaDatos: FECHA_DATOS });
  const todo = textos(doc);
  assert.ok(todo.includes('Valor del inventario'));
  assert.ok(todo.includes(`Fecha de los datos: ${fmtFechaHora(FECHA_DATOS)}`));
  // 10 * 1250075, 5 * 3000, 1.5 * 150, 4 * 45000 cents
  assert.ok(todo.includes(fmtMoneda(12500750)));
  assert.ok(todo.includes(fmtMoneda(15000)));
  assert.ok(todo.includes(fmtMoneda(225)));
  assert.ok(todo.includes(fmtMoneda(180000)));
  assert.ok(todo.includes(`Subtotal Herramientas: ${fmtMoneda(12500750)}`));
  assert.ok(todo.includes(`Subtotal Materiales: ${fmtMoneda(15000)}`));
  assert.ok(todo.includes(`Subtotal Consumibles: ${fmtMoneda(225)}`));
  assert.ok(todo.includes(`Subtotal EPP: ${fmtMoneda(180000)}`));
  assert.ok(todo.includes(`Total general: ${fmtMoneda(12695975)}`));
  for (const t of tablas(doc)) {
    assert.equal(t.headerRows, 1);
  }
});

test('valor: a product without cost contributes zero and renders an empty cost cell', () => {
  const doc = valor({ datos: DATOS, fechaDatos: FECHA_DATOS });
  const filaMartillo = tablas(doc)[0].body.map(celdas).find((f) => f[0] === 'Martillo');
  assert.deepEqual(filaMartillo, ['Martillo', String(3), '', '']);
});

test('alertasReposicion: lists restock alerts with the replica data date and Spanish headers', () => {
  const alertas = [
    { tipo: 'CONSUMIBLE', productoId: 1, nombre: 'Lija', marca: '3M', stock: 1.5, stockMinimo: 2 },
    { tipo: 'HERRAMIENTA', productoId: 1, nombre: 'Taladro', marca: 'Bosch', stock: 6, stockMinimo: 9 },
  ];
  const doc = alertasReposicion({ datos: alertas, fechaDatos: FECHA_DATOS });
  const todo = textos(doc);
  assert.ok(todo.includes('Alertas de reposición'));
  assert.ok(todo.includes(`Fecha de los datos: ${fmtFechaHora(FECHA_DATOS)}`));
  assert.ok(todo.includes('Mínimo'));
  const [tabla] = tablas(doc);
  assert.equal(tabla.headerRows, 1);
  assert.deepEqual(tabla.body.map(celdas)[1], ['CONSUMIBLE', 'Lija', '3M', fmtNumero(1.5), fmtNumero(2)]);
  assert.deepEqual(tabla.body.map(celdas)[2], ['HERRAMIENTA', 'Taladro', 'Bosch', fmtNumero(6), fmtNumero(9)]);
});

test('facturas: filters by date range (inclusive, lexicographic ISO), lists lines and per-invoice totals', () => {
  const doc = facturas({ datos: COMPRAS, fechaDatos: FECHA_DATOS, desde: '2026-03-01', hasta: '2026-03-31' });
  const todo = textos(doc);
  assert.ok(todo.includes('Facturas'));
  assert.ok(todo.includes(`Fecha de los datos: ${fmtFechaHora(FECHA_DATOS)}`));
  assert.ok(todo.some((t) => t.includes('F-100')));
  assert.ok(todo.some((t) => t.includes('F-300')));
  assert.equal(todo.some((t) => t.includes('F-200')), false, 'outside the range');
  assert.ok(todo.some((t) => t.includes('Ferretería Sur')));
  assert.ok(todo.some((t) => t.includes('Aceros Norte')));
  assert.ok(todo.includes('Taladro'));
  assert.ok(todo.includes('casco'));
  assert.ok(todo.includes(fmtMoneda(625000)));
  assert.ok(todo.includes(fmtMoneda(1250000)));
  assert.ok(todo.includes(fmtMoneda(75)));
  assert.ok(todo.some((t) => t.includes(fmtMoneda(1250075))));
  assert.ok(todo.some((t) => t.includes(fmtMoneda(50000))));
  assert.ok(todo.some((t) => t.includes(fmtMoneda(1200075))));
  assert.ok(todo.some((t) => t.includes('PARCIAL')));
  const todas = tablas(doc);
  assert.equal(todas.length, 2, 'one lines table per invoice in range');
  for (const t of todas) assert.equal(t.headerRows, 1);
  const lineaCasco = todas[0].body.map(celdas).find((f) => f[1] === 'casco');
  assert.deepEqual(lineaCasco, ['EPP', 'casco', fmtNumero(1), fmtMoneda(75), fmtMoneda(75)]);
});

test('facturas: an empty range renders a Spanish notice, not an empty table', () => {
  const doc = facturas({ datos: COMPRAS, fechaDatos: FECHA_DATOS, desde: '2027-01-01', hasta: '2027-01-31' });
  assert.deepEqual(tablas(doc), []);
  assert.ok(textos(doc).includes('No hay facturas en el rango seleccionado.'));
});

test('sin fecha de réplica: the header says so in Spanish', () => {
  const doc = alertasReposicion({ datos: [], fechaDatos: null });
  assert.ok(textos(doc).some((t) => t.startsWith('Fecha de los datos:') && t.includes('sin fecha de réplica')));
});

test('nombreArchivoReporte keeps the report name and the replica data date', () => {
  assert.equal(nombreArchivoReporte('inventario', FECHA_DATOS), 'inventario-2026-12-15.pdf');
  assert.equal(nombreArchivoReporte('valor-inventario', FECHA_DATOS), 'valor-inventario-2026-12-15.pdf');
  assert.match(nombreArchivoReporte('facturas', null), /^facturas-\d{4}-\d{2}-\d{2}\.pdf$/);
});

test('generar wraps pdfmake createPdf in a Promise and resolves the Blob (or Buffer)', async () => {
  const docDef = { content: [{ text: 'x' }] };
  let recibido = null;
  const pdfMake = {
    createPdf(d) {
      recibido = d;
      return { getBlob(cb) { cb({ tipo: 'blob' }); } };
    },
  };
  assert.deepEqual(await generar(pdfMake, docDef), { tipo: 'blob' });
  assert.equal(recibido, docDef);

  const soloBuffer = {
    createPdf() {
      return { getBuffer(cb) { cb(Buffer.from('pdf')); } };
    },
  };
  assert.deepEqual(await generar(soloBuffer, docDef), Buffer.from('pdf'));
});
