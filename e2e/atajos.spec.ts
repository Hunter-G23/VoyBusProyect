import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

async function hold(page: Page, name: string) {
  const box = (await page.getByRole('tab', { name, exact: true }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
}

test('mantener presionada una pestaña abre sus atajos y el atajo lleva a la acción', async ({ page }) => {
  await page.goto('/');
  // La pantalla de inicio se salta con un toque: esperar a que salga para que el toque largo llegue a la pestaña.
  await expect(page.getByRole('progressbar', { name: 'VoyBus' })).toHaveCount(0);
  // Líneas: el atajo enfoca la búsqueda.
  await hold(page, 'Líneas');
  const menu = page.getByRole('menu', { name: 'Atajos' });
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitem', { name: 'Buscar línea' }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('searchbox', { name: /Número o destino/ })).toBeFocused();

  // Cerrar tocando fuera no ejecuta nada. Antes, que termine de salir el mapa (la pestaña anterior se desliza afuera).
  await expect(page.getByText(/micros en circulación/)).toHaveCount(0);
  await hold(page, 'Mapa');
  await expect(page.getByRole('menu', { name: 'Atajos' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).first().click({ position: { x: 10, y: 10 } });
  await expect(page.getByRole('menu', { name: 'Atajos' })).toHaveCount(0);

  // Mi viaje: el atajo abre el lector QR (en el navegador de prueba no hay cámara: aviso y campo manual).
  // Pasajero nuevo: el demo puede quedar vinculado por otros tests y entonces el atajo no aplica.
  const email = `atajos-${test.info().project.name}-${Date.now()}@example.test`;
  await page.request.post('http://localhost:3001/api/auth/registro', { data: { nombre: 'Pasajero Atajos', correo: email, contrasena: 'VoyBusDemo2026!', confirmacion: 'VoyBusDemo2026!' } });
  await login(page, email);
  await hold(page, 'Mi viaje');
  await page.getByRole('menuitem', { name: 'Escanear QR del bus' }).click();
  await expect(page.getByRole('tab', { name: 'Mi viaje', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Código del vehículo', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Escanear QR/ })).toHaveAttribute('aria-expanded', 'true');
});
