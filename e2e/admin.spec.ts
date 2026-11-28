import { test, expect } from '@playwright/test';
import { login } from './helpers';

test('administrator confirms status changes and sees the audit actor', async ({ page }) => {
  await page.goto('/'); await login(page, 'admin@example.test');
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  const line = page.getByTestId('admin-line-129');
  await line.getByRole('radio', { name: 'Temporalmente inactiva', exact: true }).click();
  await line.getByRole('button', { name: 'Cambiar estado', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
  await expect(line.getByText(/Último cambio:/)).toBeVisible();
  await expect(line.getByText('Temporalmente inactiva', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.getByRole('tab', { name: 'Líneas', exact: true }).click();
  await page.getByRole('radio', { name: 'Temporalmente inactivas', exact: true }).click();
  await expect(page.getByRole('button', { name: /^129,/ })).toBeVisible();
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  const restored = page.getByTestId('admin-line-129');
  await restored.getByRole('radio', { name: 'Automático', exact: true }).click();
  await restored.getByRole('button', { name: 'Cambiar estado', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
  await expect(restored.getByText('Estado guardado.', { exact: true })).toBeVisible();
  await expect(restored.getByRole('button', { name: 'Cambiar estado', exact: true })).toBeDisabled();
  await expect(restored.getByRole('radio', { name: 'Automático', exact: true })).toBeChecked();
  // Back in automatic mode the simulated buses make the line active again.
  await expect(restored.getByText('Activa', { exact: true })).toHaveCount(2);
  await expect(restored.getByText('No activa', { exact: true })).toHaveCount(1);
});

test('administrator creates a driver from Users screen', async ({ page }) => {
  await page.goto('/');
  await login(page, 'admin@example.test');
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  await page.getByRole('button', { name: 'Menú de administración', exact: true }).click();
  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();

  const email = `conductor.${Date.now()}@example.test`;
  await page.getByRole('button', { name: 'Crear conductor', exact: true }).click();
  await page.getByLabel('Nombre del conductor', { exact: true }).fill('Carlos Conductor');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByLabel('Contraseña inicial', { exact: true }).fill('ClaveSegura123');
  await page.getByRole('button', { name: 'Registrar conductor', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();

  await expect(page.getByText('Conductor Carlos Conductor creado.', { exact: true })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});

test('administrator deactivates a user with confirmation', async ({ page }) => {
  await page.goto('/');
  await login(page, 'admin@example.test');
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  await page.getByRole('button', { name: 'Menú de administración', exact: true }).click();
  await page.getByRole('button', { name: 'Usuarios', exact: true }).click();

  const email = `desactivar.${Date.now()}@example.test`;
  await page.getByRole('button', { name: 'Crear conductor', exact: true }).click();
  await page.getByLabel('Nombre del conductor', { exact: true }).fill('Usuario Temporal');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByLabel('Contraseña inicial', { exact: true }).fill('ClaveSegura123');
  await page.getByRole('button', { name: 'Registrar conductor', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await page.getByLabel('Buscar por nombre o correo', { exact: true }).fill(email);
  const row = page.locator('[data-testid^="admin-user-"]').filter({ hasText: email }).first();
  await row.getByRole('button', { name: 'Desactivar', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();

  await expect(row.getByText('Inactivo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(row.getByText('Activo', { exact: true })).toBeVisible();
});

test('creating a duplicate vehicle displays an error', async ({ page }) => {
  await page.goto('/');
  await login(page, 'admin@example.test');
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  await page.getByRole('button', { name: 'Menú de administración', exact: true }).click();
  await page.getByRole('button', { name: 'Vehículos', exact: true }).click();

  const suffix = String(Date.now()).slice(-4);
  const plate = `VB${suffix}`;
  const code = `BUS-${suffix}`;

  await page.getByRole('button', { name: 'Nuevo vehículo', exact: true }).click();
  await page.getByLabel('Patente', { exact: true }).fill(plate);
  await page.getByLabel('Código de vinculación', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Registrar vehículo', exact: true }).click();
  await expect(page.getByText(`Vehículo ${plate} registrado.`, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo vehículo', exact: true }).click();
  await page.getByLabel('Patente', { exact: true }).fill(plate);
  await page.getByLabel('Código de vinculación', { exact: true }).fill(`DUP-${suffix}`);
  await page.getByRole('button', { name: 'Registrar vehículo', exact: true }).click();

  await expect(page.getByRole('alert').filter({ hasText: 'Ese valor ya está registrado.' })).toBeVisible();
});
