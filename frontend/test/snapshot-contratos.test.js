// Contratos.jsx (A.7) y el desglose por snapshot. Aserciones estructurales sobre el código:
// sin navegador y sin DOM. El panel «Desglose calculado» muestra lo que devuelve
// GET /api/contratos/{id}/prestaciones; solo el botón Calcular/Recalcular llama a
// POST /api/contratos/{id}/calcular-prestaciones. Así, editar un parámetro legal no cambia lo
// que se ve hasta recalcular. El comportamiento del servidor se verifica en
// api/test/a7-verificacion/a7-verificacion.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const contratos = readFileSync(new URL('../src/pages/Contratos.jsx', import.meta.url), 'utf8');

/** Trozo de una función del componente, hasta la siguiente declaración de primer nivel. */
const funcion = (nombre) => {
  const inicio = contratos.indexOf(`function ${nombre}(`);
  assert.ok(inicio >= 0, `falta la función ${nombre} en Contratos.jsx`);
  const fin = contratos.indexOf('\n  }\n', inicio);
  assert.ok(fin > inicio, `no se encontró el final de ${nombre}`);
  return contratos.slice(inicio, fin);
};

test('Contratos.jsx usa los ayudantes de api.js y no abre un fetch propio', () => {
  const importacion = contratos.match(/import \{([^}]*)\} from '\.\.\/api';/);
  assert.ok(importacion, 'importa los ayudantes desde ../api');
  const nombres = importacion[1].split(',').map((n) => n.trim());
  for (const nombre of ['get', 'post', 'put', 'del', 'hoy']) {
    assert.ok(nombres.includes(nombre), `api.js: falta ${nombre}`);
  }
  assert.doesNotMatch(contratos, /\bfetch\s*\(/, 'ningún fetch propio en el componente');
  assert.doesNotMatch(contratos, /XMLHttpRequest/, 'ningún cliente HTTP propio');
  assert.doesNotMatch(contratos, /auth\/token/, 'no toca los tokens de sesión');
});

test('el listado de contratos pagina, busca y ordena en el servidor', () => {
  assert.match(contratos, /useListaPaginada\(/, 'listado paginado del servidor');
  assert.match(contratos, /useDebounce\(/, 'búsqueda con debounce');
  assert.match(contratos, /\/api\/contratos\/paginado\?q=\$\{/, 'la búsqueda viaja al API');
  assert.match(contratos, /onOrdenar=\{ordenarPor\}/, 'el orden lo resuelve el hook contra el API');
  assert.doesNotMatch(contratos, /\.filter\(/, 'sin filtrado en memoria');
});

test('el formulario se guía por los catálogos del API', () => {
  assert.match(contratos, /useLista\('empleados', '\/api\/empleados'\)/, 'empleados del catálogo');
  assert.match(contratos, /useLista\('tipos-contrato', '\/api\/tipos-contrato'\)/, 'tipos de contrato del catálogo');
  assert.match(contratos, /CATEGORIA_APRENDIZAJE = 'APRENDIZAJE'/, 'la categoría del catálogo decide el campo de fase');
  assert.match(contratos, /faseAprendizaje/, 'campo de fase de aprendizaje');
  assert.match(contratos, /<option value="LECTIVA">/, 'fase lectiva');
  assert.match(contratos, /<option value="PRACTICA">/, 'fase práctica');
  assert.match(contratos, /<option value="EVENTUAL">/, 'extra eventual');
  assert.match(contratos, /<option value="RECURRENTE">/, 'extra recurrente');
});

test('el contrato se envía con la forma de ContratoEntrada y el dinero en centavos', () => {
  assert.match(contratos, /empleado: empleadoId \? \{ id: empleadoId \} : null/, 'empleado como referencia { id }');
  assert.match(contratos, /tipoContrato: tipoContratoId \? \{ id: tipoContratoId \} : null/, 'tipoContrato como referencia { id }');
  assert.match(contratos, /remuneracionMensual: pesosACentavos\(/, 'pesos escritos -> centavos (C5)');
  assert.match(contratos, /centavosAPesosTexto\(d\.remuneracionMensual\)/, 'centavos -> texto de pesos al editar');
});

test('el desglose es el snapshot que devuelve el API, no un cálculo del cliente', () => {
  assert.match(contratos, /Desglose calculado/, 'panel del snapshot');
  assert.match(contratos, /get\(`\/api\/contratos\/\$\{item\.id\}\/prestaciones`\)/, 'lee el snapshot persistido');
  assert.match(contratos, /prestaciones\.calculadas/, 'líneas calculadas del API');
  assert.match(contratos, /prestaciones\.extras/, 'extras del API');
  assert.match(contratos, /prestaciones\.totalEmpleador/, 'total del API');
  assert.match(contratos, /l\.porcentaje/, 'el porcentaje mostrado es el de la línea calculada');
  assert.match(contratos, /fmtMoneda\(l\.valorMensual\)/, 'el valor mensual mostrado es el de la línea');
  assert.match(contratos, /fmtMoneda\(l\.valorAnual\)/, 'el valor anual mostrado es el de la línea');
  assert.doesNotMatch(
    contratos,
    /\b(8\.33|4\.17|0\.522)\b|porcentajeSalud|porcentajePension|porcentajeArl|porcentajeCaja|porcentajeSena|porcentajeIcbf/,
    'ningún porcentaje legal ni parámetro del cálculo vive en el componente',
  );
});

test('abrir el desglose solo lee; únicamente Calcular/Recalcular pide un cálculo nuevo', () => {
  const abrir = funcion('abrirPrestaciones');
  assert.match(abrir, /get\(`\/api\/contratos\/\$\{item\.id\}\/prestaciones`\)/, 'abrir lee el snapshot');
  assert.doesNotMatch(abrir, /calcular-prestaciones/, 'abrir no recalcula');
  assert.doesNotMatch(abrir, /\bpost\(/, 'abrir no escribe');

  const recalcular = funcion('recalcular');
  assert.match(recalcular, /post\(`\/api\/contratos\/\$\{contratoPrest\.id\}\/calcular-prestaciones`\)/, 'recalcular llama al endpoint');
  assert.match(recalcular, /setPrestaciones\(await post\(/, 'el panel se reemplaza con la respuesta del recálculo');

  assert.equal(
    (contratos.match(/calcular-prestaciones/g) ?? []).length, 1,
    'calcular-prestaciones aparece una sola vez en el componente',
  );
});

test('las prestaciones extra usan los endpoints documentados', () => {
  assert.match(
    contratos,
    /post\(`\/api\/contratos\/\$\{contratoPrest\.id\}\/prestaciones`, \{ \.\.\.extraForm, valor: pesosACentavos\(extraForm\.valor\) \}\)/,
    'alta de extra con el valor en centavos',
  );
  assert.match(contratos, /del\(`\/api\/contratos\/\$\{contratoPrest\.id\}\/prestaciones\/\$\{extra\.id\}`\)/, 'anulación del extra');
  assert.match(contratos, /post\(`\/api\/contratos\/\$\{item\.id\}\/concluir`\)/, 'concluir contrato');
  assert.match(contratos, /del\(`\/api\/contratos\/\$\{item\.id\}`\)/, 'anular contrato (C4)');
});
