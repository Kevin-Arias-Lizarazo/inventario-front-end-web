import { test, expect } from '@playwright/test';

const CLAVE_ADMIN = process.env.E2E_ADMIN_PASSWORD || 'AdminSseE2e2026!';

async function iniciarSesion(page) {
  await page.goto('/compras/proveedores');
  await page.getByLabel('Usuario', { exact: true }).fill('admin');
  await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE_ADMIN);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Proveedores', exact: true })).toBeVisible();
}

async function crearProveedor(page, nombre) {
  await page.getByRole('button', { name: '+ Nuevo proveedor' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo proveedor' });
  await dialogo.locator('.campo').filter({ hasText: 'Nombre *' }).locator('input').fill(nombre);
  await dialogo.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('cell', { name: nombre, exact: true })).toBeVisible();
}

test('un proveedor creado en otra pestaña aparece en vivo y la sesión sigue tras el logout ajeno', async ({ browser }) => {
  const sufijo = Date.now();
  const nombreB = `Proveedor SSE B ${sufijo}`;
  const nombreA = `Proveedor SSE A ${sufijo}`;

  const contextoA = await browser.newContext();
  const contextoB = await browser.newContext();
  const pageA = await contextoA.newPage();
  const pageB = await contextoB.newPage();

  const streamA = pageA.waitForResponse(
    (r) => r.url().includes('/api/cambios/suscripcion') && r.status() === 200
  );
  await iniciarSesion(pageA);
  await streamA;
  await pageA.evaluate(() => {
    window.__marcaSinRecarga = 'viva';
  });

  await iniciarSesion(pageB);
  await crearProveedor(pageB, nombreB);

  await expect(pageA.getByRole('cell', { name: nombreB, exact: true })).toBeVisible({ timeout: 10_000 });
  expect(await pageA.evaluate(() => window.__marcaSinRecarga)).toBe('viva');

  await pageB.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(pageB.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();

  await crearProveedor(pageA, nombreA);
  await expect(pageA.getByRole('cell', { name: nombreA, exact: true })).toBeVisible({ timeout: 10_000 });

  await contextoA.close();
  await contextoB.close();
});
