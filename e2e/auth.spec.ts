import { expect, test, type Page } from '@playwright/test';

const password = 'VoyBusDemo2026!';

async function openAuth(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Bienvenido a VoyBus' })).toBeVisible();
}

async function fillRegistration(page: Page, email: string) {
  await page.getByRole('button', { name: 'Crear una cuenta', exact: true }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Pasajero Auth');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Crear cuenta de pasajero', exact: true }).click();
}

test('registra por correo e ingresa con la cuenta nueva', async ({ page }, testInfo) => {
  const email = `auth-${testInfo.project.name}-${Date.now()}@example.test`;
  await openAuth(page);
  await fillRegistration(page, email);
  await expect(page.getByText('Tu cuenta está creada. Ingresa con tu correo y contraseña.')).toBeVisible();
  await page.getByRole('button', { name: 'Ingresar', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Agrega una foto' })).toBeVisible();
  await page.getByRole('button', { name: 'Omitir', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Perfil: Pasajero Auth/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Perfil: Pasajero Auth/ })).toBeVisible();
});

test('ofrece ingresar cuando el correo ya existe', async ({ page }) => {
  await openAuth(page);
  await fillRegistration(page, 'pasajero@example.test');
  await expect(page.getByText('Este correo ya tiene una cuenta.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Ya tengo una cuenta', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bienvenido a VoyBus' })).toBeVisible();
  await expect(page.getByLabel('Correo electrónico', { exact: true })).toHaveValue('pasajero@example.test');
});

test('solicita un SMS en modo dev y valida el formato del código', async ({ page }, testInfo) => {
  await openAuth(page);
  await page.getByRole('button', { name: 'Continuar con teléfono', exact: true }).click();
  await expect(page.getByText('Prefijo de Chile +56')).toBeVisible();
  const suffix = String(Date.now() % 10_000_000).padStart(7, '0');
  await page.getByLabel('Número de teléfono', { exact: true }).fill(`9${testInfo.project.name === 'mobile-web' ? '1' : '2'}${suffix}`);
  const sent = page.waitForResponse(response => response.url().endsWith('/auth/telefono/codigo') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  expect(await (await sent).json()).toMatchObject({ enviado: true, modo: 'dev' });
  await expect(page.getByRole('heading', { name: 'Verifica tu teléfono' })).toBeVisible();
  await expect(page.getByText('El código aparece en la consola del backend.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Reenviar en \d+ s$/ })).toBeDisabled();
  const code = page.getByLabel('Código de 6 dígitos', { exact: true });
  await code.fill('12345');
  await page.getByRole('button', { name: 'Verificar código', exact: true }).click();
  await expect(page.getByText('Escribe exactamente 6 dígitos.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Verifica tu teléfono' })).toBeVisible();
});
