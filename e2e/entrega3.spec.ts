import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { login } from './helpers';
import type { Comunicado, Inbox, Incidencia, Route, Turno } from '../front/src/types';

const api = 'http://localhost:3001/api';
const password = 'VoyBusDemo2026!';

test('el conductor inicia su turno, cambia el estado del vehículo y muestra el QR', async ({ page, playwright }) => {
  await page.goto('/');
  await login(page, 'conductor@example.test');
  const getInbox = async (): Promise<Inbox> => (await page.request.get(`${api}/conductor/servicio/solicitudes`)).json();
  const post = async (path: string, data: object) => {
    const response = await page.request.post(`${api}/conductor/servicio${path}`, { data, headers: { 'Idempotency-Key': randomUUID() } });
    expect(response.ok()).toBeTruthy();
  };
  const options = async () => (await page.request.get(`${api}/conductor/opciones`)).json();
  const original = (await getInbox()).servicio!;
  let incidentId: number | undefined;
  try {
    await post('/cerrar', {});
    // La bandeja se refresca cada 5 s: margen para un ciclo completo.
    await expect(page.getByText('Sin servicio asignado', { exact: true })).toBeVisible({ timeout: 12_000 });
    // El seed deja un turno que se puede iniciar ahora (inicio -1 h, fin +6 h).
    const turnos: Turno[] = (await (await page.request.get(`${api}/conductor/turnos`)).json()).turnos;
    const now = Date.now();
    const shift = turnos.find(item => item.estado === 'programado' && Date.parse(item.inicio) - 30 * 60000 <= now && Date.parse(item.fin) >= now);
    await expect(page.getByRole('heading', { name: 'Mis turnos', exact: true })).toBeVisible();
    // La API de E2E comparte la base entre proyectos: el segundo ya encuentra el turno del seed completado.
    test.skip(!shift, 'el turno del seed ya se inició y completó en el proyecto anterior');
    const picked = shift!;
    const card = page.getByTestId(`driver-shift-${picked.id}`);
    await expect(card).toBeVisible();
    await expect(card.getByText('Programado')).toBeVisible();
    await card.getByRole('button', { name: /^Iniciar este turno/ }).click();
    await expect(page.getByText('Servicio activo', { exact: true })).toBeVisible();
    const started = (await getInbox()).servicio as Record<string, unknown>;
    expect(started.codigo_vinculacion).toBe(picked.vehiculo.codigo_vinculacion);
    expect(started.turno_id).toBe(picked.id);

    // Estado del vehículo: «fuera de servicio» pide confirmación y cancelar no cambia nada.
    await expect(page.getByRole('heading', { name: 'Estado del vehículo', exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Fuera de servicio', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar estado', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Declarar fuera de servicio').first()).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(((await getInbox()).servicio as Record<string, unknown>).estado_operativo).not.toBe('fuera_de_servicio');

    // Con falla: exige tipo y gravedad y registra una incidencia.
    await page.getByRole('radio', { name: 'Con falla', exact: true }).click();
    await page.getByRole('radio', { name: 'Falla mecánica', exact: true }).click();
    await page.getByRole('radio', { name: 'Media', exact: true }).click();
    await page.getByLabel('Descripción (opcional)', { exact: true }).fill('Ruido en el motor (prueba E2E)');
    await page.getByRole('button', { name: 'Guardar estado', exact: true }).click();
    await expect(page.getByText('Estado actualizado e incidencia registrada.', { exact: true })).toBeVisible();
    await expect(page.getByText('Estado actual: Con falla', { exact: true })).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText('Falla mecánica · gravedad Media', { exact: true }).first()).toBeVisible();
    const mine: Incidencia[] = (await (await page.request.get(`${api}/conductor/incidencias`)).json()).incidencias;
    incidentId = mine.find(item => item.descripcion.includes('prueba E2E'))?.id;
    expect(incidentId).toBeTruthy();

    // QR del código de vinculación.
    await page.getByRole('button', { name: 'Mostrar QR', exact: true }).click();
    await expect(page.getByRole('img', { name: `Código QR del vehículo ${picked.vehiculo.codigo_vinculacion}`, exact: true })).toBeVisible();
    await expect(page.getByText(picked.vehiculo.codigo_vinculacion, { exact: true }).last()).toBeVisible();
    await page.getByRole('button', { name: 'Ocultar QR', exact: true }).click();
    await expect(page.getByRole('img', { name: /^Código QR/ })).toHaveCount(0);
  } finally {
    // Devuelve el entorno al estado del seed: vehículo operativo, incidencia resuelta y servicio original.
    const current = (await getInbox()).servicio;
    if (current) await page.request.put(`${api}/conductor/vehiculo/estado`, { data: { estado_operativo: 'operativo' } });
    if (incidentId) {
      const admin = await playwright.request.newContext({ baseURL: `${api}/` });
      await admin.post('auth/login', { data: { correo: 'admin@example.test', contrasena: password } });
      await admin.patch(`admin/incidencias/${incidentId}`, { data: { estado: 'resuelta' } });
      await admin.dispose();
    }
    if (current?.id !== original.id) {
      if (current) await post('/cerrar', {});
      const available = await options();
      const vehicle = available.vehiculos.find((item: { codigo_vinculacion: string }) => item.codigo_vinculacion === original.codigo_vinculacion);
      const route = available.recorridos.find((item: Route) => item.id === original.recorrido_id);
      await post('', { vehiculo_id: vehicle.id, recorrido_id: route.id });
      if (original.ultima_posicion > 0) await post('/avance', { posicion: original.ultima_posicion });
    }
  }
});

test('el pasajero ve el comunicado vigente y puede descartarlo', async ({ page }) => {
  await page.goto('/');
  await login(page);
  const comunicados: Comunicado[] = (await (await page.request.get(`${api}/comunicados`)).json()).comunicados;
  expect(comunicados.length, 'el seed debe traer un comunicado vigente').toBeGreaterThan(0);
  const first = comunicados[0];
  await page.getByRole('tab', { name: 'Mi viaje', exact: true }).click();
  const banner = page.getByTestId(`comunicado-${first.id}`);
  // While the tabs slide, the map leaving also shows the banner; wait until only Mi viaje's remains.
  await expect(banner).toHaveCount(1);
  await expect(banner).toBeVisible();
  await expect(banner.getByText(first.titulo, { exact: true })).toBeVisible();
  await expect(banner.getByText(first.mensaje, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Descartar comunicado: ${first.titulo}`, exact: true }).click();
  await expect(banner).toHaveCount(0);
});
