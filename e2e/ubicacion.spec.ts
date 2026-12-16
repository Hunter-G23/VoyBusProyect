import { test, expect, type Page } from '@playwright/test';

// RF26: centrar el mapa en la ubicación del usuario, con permiso aceptado, denegado, GPS apagado y fuera de la ciudad.
const myLocation = (page: Page) => page.getByRole('button', { name: 'Mi ubicación', exact: true });

/** Simula un fallo de geolocalización del navegador (1 = permiso denegado, 2 = posición no disponible). */
async function failGeolocation(page: Page, code: 1 | 2) {
  await page.addInitScript((errorCode) => {
    const error = { code: errorCode, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: 'simulado' };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) => setTimeout(() => fail(error), 50), watchPosition: () => 0, clearWatch: () => {} },
    });
  }, code);
}

test('permiso aceptado en Antofagasta: muestra tu ubicación sin avisos', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -23.6509, longitude: -70.3975 });
  await page.goto('/');
  await myLocation(page).click();
  await expect(page.getByLabel('Tu ubicación', { exact: true })).toBeAttached();
  await expect(page.getByText('Estás fuera de Antofagasta')).toHaveCount(0);
  await expect(page.getByText('No tenemos permiso')).toHaveCount(0);
});

test('fuera de la ciudad: centra igual y avisa que no hay micros', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -33.4489, longitude: -70.6693 }); // Santiago
  await page.goto('/');
  await myLocation(page).click();
  await expect(page.getByLabel('Tu ubicación', { exact: true })).toBeAttached();
  await expect(page.getByText('Estás fuera de Antofagasta: aquí no hay micros de esta red.')).toBeVisible();
});

test('permiso denegado: explica cómo activarlo', async ({ page }) => {
  await failGeolocation(page, 1);
  await page.goto('/');
  await myLocation(page).click();
  await expect(page.getByText('No tenemos permiso para usar tu ubicación.', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Tu ubicación', { exact: true })).toHaveCount(0);
});

test('GPS apagado: pide revisar el GPS y permite reintentar', async ({ page }) => {
  await failGeolocation(page, 2);
  await page.goto('/');
  await myLocation(page).click();
  await expect(page.getByText('No pudimos obtener tu ubicación.', { exact: false })).toBeVisible();
  await expect(myLocation(page)).toBeEnabled();
});
