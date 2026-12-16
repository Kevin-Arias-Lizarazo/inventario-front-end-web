// Cloud portal screen (src/pages/Nube.jsx): the menu entry must be reachable by ADMIN and
// SUPERVISOR, which in components/Layout.jsx means living in the shared GRUPOS list, never in
// the ADMIN-only group.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRUPOS, GRUPO_ADMIN, itemActivo, itemDeRuta } from '../src/secciones.js';

const grupoNube = GRUPOS.find((g) => g.items.some((i) => i.to === '/nube'));
const itemNube = grupoNube?.items.find((i) => i.to === '/nube');

test('the /nube entry lives in the shared menu, so ADMIN and SUPERVISOR both see it', () => {
  assert.ok(itemNube, '/nube is missing from GRUPOS');
  assert.equal(itemNube.label, 'Conexión con la nube');
  assert.ok(itemNube.icono, 'the menu item needs an icon name');
  assert.ok(grupoNube.icono, 'the menu group needs an icon name');
});

test('the /nube entry is not inside the ADMIN-only group', () => {
  assert.equal(GRUPO_ADMIN.items.some((i) => i.to === '/nube'), false);
});

test('the route resolves to its own menu item for both role menus', () => {
  const deSupervisor = itemDeRuta(GRUPOS, '/nube');
  assert.ok(deSupervisor, '/nube does not resolve in the shared menu');
  assert.equal(deSupervisor.grupo, grupoNube);
  assert.equal(deSupervisor.item.to, '/nube');
  const deAdmin = itemDeRuta([...GRUPOS, GRUPO_ADMIN], '/nube');
  assert.equal(deAdmin?.item.to, '/nube');
});

test('the menu entry only highlights on its own page, not on subpaths', () => {
  assert.equal(itemActivo(itemNube, '/nube'), true);
  assert.equal(itemActivo(itemNube, '/nube/algo'), false);
  assert.equal(itemActivo(itemNube, '/otra'), false);
});
