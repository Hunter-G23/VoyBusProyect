import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

async function openAdminSection(page: Page, section: string) {
  await page.goto('/');
  await login(page, 'admin@example.test');
  await page.getByRole('button', { name: 'Estado de líneas', exact: true }).click();
  await page.getByRole('button', { name: 'Menú de administración', exact: true }).click();
  await page.getByRole('button', { name: section, exact: true }).click();
}

const pad = (value: number) => String(value).padStart(2, '0');

test('administrator assigns a shift, sees it listed, gets a clear overlap error and cancels it', async ({ page }) => {
  await openAdminSection(page, 'Turnos');
  // A far, random day keeps repeated runs (mobile and desktop projects share one database) from overlapping.
  const day = new Date();
  day.setDate(day.getDate() + 40 + Math.floor(Math.random() * 300));
  const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

  async function fillForm(start: string, end: string) {
    await page.getByRole('radio', { name: 'Conductor Norte', exact: true }).click();
    await page.getByRole('radio', { name: /^DEMO04/ }).click();
    await page.getByRole('radiogroup', { name: 'Recorrido', exact: true }).getByRole('radio').first().click();
    await page.getByLabel('Fecha (AAAA-MM-DD)', { exact: true }).fill(date);
    await page.getByLabel('Hora de inicio (HH:MM)', { exact: true }).fill(start);
    await page.getByLabel('Hora de fin (HH:MM)', { exact: true }).fill(end);
    await page.getByRole('button', { name: 'Asignar', exact: true }).click();
  }

  await page.getByRole('button', { name: 'Asignar turno', exact: true }).click();
  await fillForm('08:00', '10:00');
  await expect(page.getByText('Turno asignado.', { exact: true })).toBeVisible();
  const row = page.locator('[data-testid^="admin-turno-"]').filter({ hasText: 'Conductor Norte' });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('Programado', { exact: true })).toBeVisible();
  await expect(row.getByText(/08:00/)).toBeVisible();

  // Same driver and day again: the server answers 409 TURNO_SOLAPADO and the form explains it.
  await page.getByRole('button', { name: 'Asignar turno', exact: true }).click();
  await fillForm('09:00', '11:00');
  await expect(page.getByRole('alert').filter({ hasText: 'ya tiene otro turno en ese horario' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();

  await row.getByRole('button', { name: 'Cancelar turno de Conductor Norte', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Turno cancelado.', { exact: true })).toBeVisible();
  await expect(row.getByText('Cancelado', { exact: true })).toBeVisible();
});

test('administrator sees the operations dashboard with its summary', async ({ page }) => {
  await openAdminSection(page, 'Monitoreo');
  await expect(page.getByRole('heading', { name: 'Monitoreo', exact: true })).toBeVisible();
  await expect(page.getByLabel(/^Servicios activos: \d+$/)).toBeVisible();
  await expect(page.getByLabel(/^Vehículos operativos: \d+$/)).toBeVisible();
  await expect(page.getByLabel(/^Incidencias abiertas: \d+$/)).toBeVisible();
  await expect(page.getByLabel(/^Turnos hoy: \d+$/)).toBeVisible();
  await expect(page.getByLabel(/^Turnos sin iniciar: \d+$/)).toBeVisible();
  await expect(page.getByText(/^Actualizado hace \d+ s$/)).toBeVisible();
  // The demo seed starts two services, each shown with its driver and plate.
  await expect(page.locator('[data-testid^="admin-service-"]').first()).toBeVisible();
});

test('administrator publishes an announcement and deactivates it with undo', async ({ page }) => {
  await openAdminSection(page, 'Comunicados');
  const title = `Aviso e2e ${Date.now()}`;
  await page.getByRole('button', { name: 'Nuevo comunicado', exact: true }).click();
  await page.getByLabel('Título', { exact: true }).fill(title);
  await page.getByLabel('Mensaje', { exact: true }).fill('Mensaje de prueba para pasajeros y conductores.');
  await page.getByRole('button', { name: 'Publicar comunicado', exact: true }).click();
  await expect(page.getByText(`Comunicado «${title}» publicado.`, { exact: true })).toBeVisible();

  const row = page.locator('[data-testid^="admin-notice-"]').filter({ hasText: title });
  await expect(row.getByText('Activo', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: `Desactivar comunicado ${title}`, exact: true }).click();
  await expect(row.getByText('Inactivo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(row.getByText('Activo', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: `Desactivar comunicado ${title}`, exact: true }).click();
  await expect(row.getByText('Inactivo', { exact: true })).toBeVisible();
});
