import { test, expect } from '@playwright/test';
import { login } from './helpers';

test('each profile option opens a separate screen and Back returns to the menu', async ({ page }) => {
  await page.goto('/'); await login(page);
  await page.getByRole('button', { name: /^Perfil:/ }).click();
  const options = ['Editar perfil', 'Historial de viajes', 'Cuenta y acceso', 'Preferencias', 'Mapa y accesibilidad', 'Privacidad y datos', 'Ayuda y acerca de'];
  for (const title of options) {
    await page.getByRole('button', { name: title, exact: true }).click();
    const heading = page.getByRole('heading', { name: title, exact: true });
    await expect(heading).toHaveCount(1);
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page.getByRole('button', { name: 'Salir', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
    await expect(heading).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editar perfil', exact: true })).toHaveCount(0);
});

test('profile edits name and persists language/theme; wrong password keeps session', async ({ page }) => {
  await page.goto('/'); await login(page);
  await page.getByRole('button', { name: /^Perfil:/ }).click();
  await page.getByRole('button', { name: 'Editar perfil', exact: true }).click();
  const name = page.getByLabel('Nombre', { exact: true });
  const previousName = await name.inputValue();
  const newName = `Pasajero Perfil ${Date.now()}`;
  await name.fill(newName);
  await page.getByRole('button', { name: 'Guardar nombre', exact: true }).click();
  await expect(page.getByText('Nombre guardado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.getByRole('heading', { name: newName, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(page.getByRole('heading', { name: previousName, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cuenta y acceso', exact: true }).click();
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByLabel('Contraseña actual', { exact: true }).fill('incorrecta');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill('VoyBusNueva2026!');
  await page.getByLabel('Confirmar nueva contraseña', { exact: true }).fill('VoyBusNueva2026!');
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
  await expect(page.getByText('La contraseña actual no es correcta.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Perfil:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Preferencias', exact: true }).click();
  await page.getByRole('radio', { name: 'Oscuro', exact: true }).click();
  await page.getByRole('radio', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Profile:/ }).click();
  await page.getByRole('button', { name: 'Preferences', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Español', exact: true }).click();
  await page.getByRole('radio', { name: 'Sistema', exact: true }).click();
});

test('password change renews this session and closes another session', async ({ page, playwright }, info) => {
  const email = `security-${info.project.name}-${Date.now()}@example.test`;
  const oldPassword = 'VoyBusDemo2026!'; const newPassword = 'VoyBusNueva2026!';
  await page.request.post('http://localhost:3001/api/auth/registro', { data: { nombre: 'Pasajero Seguridad', correo: email, contrasena: oldPassword, confirmacion: oldPassword } });
  const other = await playwright.request.newContext({ baseURL: 'http://localhost:3001/api/' });
  await other.post('auth/login', { data: { correo: email, contrasena: oldPassword } });
  await page.goto('/'); await login(page, email, oldPassword);
  await page.getByRole('button', { name: /^Perfil:/ }).click();
  await page.getByRole('button', { name: 'Cuenta y acceso', exact: true }).click();
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByLabel('Contraseña actual', { exact: true }).fill(oldPassword);
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirmar nueva contraseña', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
  await expect(page.getByText('Contraseña actualizada. Las demás sesiones se cerraron.', { exact: true })).toBeVisible();
  expect((await page.request.get('http://localhost:3001/api/auth/me')).status()).toBe(200);
  expect((await other.get('auth/me')).status()).toBe(401);
  await other.dispose();
});

test('profile accepts a square photo and removes it', async ({ page }) => {
  await page.goto('/'); await login(page);
  await page.getByRole('button', { name: /^Perfil:/ }).click();
  await page.getByRole('button', { name: 'Editar perfil', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Cambiar foto', exact: true }).click();
  const upload = page.waitForResponse(response => response.url().includes('/auth/me/foto') && response.request().method() === 'PUT');
  await (await chooser).setFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFqkAAAAASUVORK5CYII=', 'base64') });
  expect((await upload).status()).toBe(200);
  await expect(page.getByText('Cambios guardados.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Quitar foto', exact: true }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused();
  await confirmation.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect.poll(async () => (await page.request.get('http://localhost:3001/api/auth/me/foto')).status()).toBe(404);
});

test('visitors without an account can change theme and language from Settings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await page.getByRole('radio', { name: 'Oscuro', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Oscuro', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true }).first()).toBeVisible();
});

test('visitors can open accessibility settings and send a report from Help', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await page.getByRole('button', { name: 'Mapa y accesibilidad', exact: true }).click();
  const heading = page.getByRole('heading', { name: 'Mapa y accesibilidad', exact: true });
  await expect(heading).toHaveCount(1);
  await expect(heading).toBeFocused();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.getByRole('button', { name: 'Ayuda y acerca de', exact: true }).click();
  const question = page.getByRole('button', { name: '¿Las micros del mapa están en tiempo real?' });
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('radio', { name: 'Sugerencia', exact: true }).click();
  const send = page.getByRole('button', { name: 'Enviar reporte', exact: true });
  await page.getByLabel('Mensaje', { exact: true }).fill('Corto');
  await expect(send).toBeDisabled();
  const message = 'Agregar información de los recorridos.';
  await page.getByLabel('Mensaje', { exact: true }).fill(message);
  await page.route('**/api/reportes', async route => {
    expect(route.request().postDataJSON()).toMatchObject({ tipo: 'sugerencia', mensaje: message });
    await route.fulfill({ status: 201, json: { reporte: { id: 1 } } });
  });
  await send.click();
  await expect(page.getByText('Recibimos tu reporte.', { exact: true })).toBeVisible();
});
