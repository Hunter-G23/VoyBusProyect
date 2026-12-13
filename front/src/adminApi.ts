import { api, apiJson } from './api';
import type { Comunicado, EstadoOperativo, Incidencia, LineStatus, Stop, Turno } from './types';

export type UserRole = 'pasajero' | 'conductor' | 'administrador';

export type AdminUser = {
  id: number;
  nombre: string;
  correo: string | null;
  telefono?: string | null;
  rol: UserRole;
  activo: boolean | 0 | 1;
  creado_en?: string;
};

export type AdminUsersResponse = {
  usuarios: AdminUser[];
  total?: number;
  pagina?: number;
  paginas?: number;
  por_pagina?: number;
  limite?: number;
};

export type AdminUsersQuery = {
  q?: string;
  rol?: UserRole | '';
  activo?: '' | '1' | '0';
  pagina?: number;
};

export type CreateDriverInput = {
  nombre: string;
  correo: string;
  contrasena: string;
};

export type PatchUserInput = {
  activo?: boolean;
  rol?: UserRole;
};

export type AdminVehicle = {
  id: number;
  patente: string;
  codigo_vinculacion: string;
  activo: boolean | 0 | 1;
  estado_operativo?: EstadoOperativo;
  incidencias_abiertas?: number;
};

export type CreateVehicleInput = {
  patente: string;
  codigo_vinculacion: string;
};

export type PatchVehicleInput = {
  patente?: string;
  codigo_vinculacion?: string;
  activo?: boolean;
};

export type AdminLine = {
  id: number;
  codigo: string;
  nombre: string;
  activa?: boolean | 0 | 1;
  activo?: boolean | 0 | 1;
  estado?: LineStatus;
  modo_estado?: 'auto' | 'manual';
  color?: string | null;
  color_texto?: string | null;
  electrica?: boolean | 0 | 1;
};

export type CreateLineInput = {
  codigo: string;
  nombre: string;
  color?: string;
  electrica?: boolean;
};

export type PatchLineInput = {
  codigo?: string;
  nombre?: string;
  activa?: boolean;
  color?: string;
  electrica?: boolean;
};

export type AdminRoute = {
  id: number;
  linea_id?: number;
  nombre: string;
  sentido: string;
  origen: string;
  destino: string;
  activo?: boolean | 0 | 1;
  codigo?: string | null;
  variante?: boolean | 0 | 1;
};

export type CreateRouteInput = {
  nombre: string;
  sentido: string;
  origen: string;
  destino: string;
  codigo?: string;
  variante?: boolean;
};

export type PatchRouteInput = {
  nombre?: string;
  sentido?: string;
  origen?: string;
  destino?: string;
  activo?: boolean;
};

export type AdminStop = {
  id: number;
  codigo: string;
  nombre: string;
  latitud: number;
  longitud: number;
  activo: boolean | 0 | 1;
};

export type CreateStopInput = {
  nombre: string;
  codigo: string;
  latitud: number;
  longitud: number;
};

export type PatchStopInput = {
  nombre?: string;
  codigo?: string;
  latitud?: number;
  longitud?: number;
  activo?: boolean;
};

export function isFlagActive(value: boolean | 0 | 1 | undefined, fallback = true): boolean {
  if (value === undefined) return fallback;
  return value === true || value === 1;
}

export function buildUsersPath(query: AdminUsersQuery = {}): string {
  const params = new URLSearchParams();
  const trimmed = query.q?.trim();
  if (trimmed) params.set('q', trimmed);
  if (query.rol) params.set('rol', query.rol);
  if (query.activo === '0' || query.activo === '1') params.set('activo', query.activo);
  if (query.pagina && query.pagina > 1) params.set('pagina', String(query.pagina));
  const qs = params.toString();
  return qs ? `/admin/usuarios?${qs}` : '/admin/usuarios';
}

export function listUsers(query: AdminUsersQuery = {}): Promise<AdminUsersResponse> {
  return api<AdminUsersResponse>(buildUsersPath(query));
}

export function createDriver(input: CreateDriverInput): Promise<{ usuario: AdminUser }> {
  return api<{ usuario: AdminUser }>('/admin/conductores', input);
}

export function updateUser(id: number, input: PatchUserInput): Promise<{ usuario: AdminUser }> {
  return apiJson<{ usuario: AdminUser }>(`/admin/usuarios/${id}`, 'PATCH', input);
}

export function listVehicles(): Promise<{ vehiculos: AdminVehicle[] }> {
  return api<{ vehiculos: AdminVehicle[] }>('/admin/vehiculos');
}

export function createVehicle(input: CreateVehicleInput): Promise<{ vehiculo: AdminVehicle }> {
  return api<{ vehiculo: AdminVehicle }>('/admin/vehiculos', input);
}

export function updateVehicle(id: number, input: PatchVehicleInput): Promise<{ vehiculo: AdminVehicle }> {
  return apiJson<{ vehiculo: AdminVehicle }>(`/admin/vehiculos/${id}`, 'PATCH', input);
}

export function listAdminLines(): Promise<{ lineas: AdminLine[] }> {
  return api<{ lineas: AdminLine[] }>('/admin/lineas');
}

export function createLine(input: CreateLineInput): Promise<{ linea: AdminLine }> {
  return api<{ linea: AdminLine }>('/admin/lineas', input);
}

export function updateLine(id: number, input: PatchLineInput): Promise<{ linea: AdminLine }> {
  return apiJson<{ linea: AdminLine }>(`/admin/lineas/${id}`, 'PATCH', input);
}

export function listLineRoutes(lineId: number): Promise<{ recorridos: AdminRoute[] }> {
  return api<{ recorridos: AdminRoute[] }>(`/admin/recorridos?linea_id=${lineId}`);
}

export function createRoute(lineId: number, input: CreateRouteInput): Promise<{ recorrido: AdminRoute }> {
  return api<{ recorrido: AdminRoute }>('/admin/recorridos', { ...input, linea_id: lineId });
}

export function updateRoute(id: number, input: PatchRouteInput): Promise<{ recorrido: AdminRoute }> {
  return apiJson<{ recorrido: AdminRoute }>(`/admin/recorridos/${id}`, 'PATCH', input);
}

export function listRouteStops(routeId: number): Promise<{ paraderos: Stop[] }> {
  return api<{ paraderos: Stop[] }>(`/red/recorridos/${routeId}/paraderos`);
}

export function saveRouteStops(
  routeId: number,
  stopIds: number[],
): Promise<{ paraderos?: { id: number; paradero_id: number; posicion: number }[] }> {
  return apiJson<{ paraderos?: { id: number; paradero_id: number; posicion: number }[] }>(
    `/admin/recorridos/${routeId}/paraderos`,
    'PUT',
    { paraderos: stopIds.map((paradero_id, index) => ({ paradero_id, posicion: index + 1 })) },
  );
}

export function listStops(): Promise<{ paraderos: AdminStop[] }> {
  return api<{ paraderos: AdminStop[] }>('/admin/paraderos');
}

export function createStop(input: CreateStopInput): Promise<{ paradero: AdminStop }> {
  return api<{ paradero: AdminStop }>('/admin/paraderos', input);
}

export function updateStop(id: number, input: PatchStopInput): Promise<{ paradero: AdminStop }> {
  return apiJson<{ paradero: AdminStop }>(`/admin/paraderos/${id}`, 'PATCH', input);
}

export type TurnoInput = { conductor_id: number; vehiculo_id: number; recorrido_id: number; inicio: string; fin: string };

export function createTurno(input: TurnoInput): Promise<{ turno: Turno }> {
  return api<{ turno: Turno }>('/admin/turnos', input);
}

export function updateTurno(id: number, input: Partial<TurnoInput> | { estado: 'cancelado' }): Promise<{ turno: Turno }> {
  return apiJson<{ turno: Turno }>(`/admin/turnos/${id}`, 'PATCH', input);
}

export function resolveIncidencia(id: number): Promise<{ incidencia: Incidencia }> {
  return apiJson<{ incidencia: Incidencia }>(`/admin/incidencias/${id}`, 'PATCH', { estado: 'resuelta' });
}

export type ComunicadoInput = {
  titulo: string;
  mensaje: string;
  audiencia: Comunicado['audiencia'];
  linea_id?: number;
  fin?: string;
};

export function createComunicado(input: ComunicadoInput): Promise<{ comunicado: Comunicado }> {
  return api<{ comunicado: Comunicado }>('/admin/comunicados', input);
}

export function updateComunicado(id: number, input: { activo?: boolean }): Promise<{ comunicado: Comunicado }> {
  return apiJson<{ comunicado: Comunicado }>(`/admin/comunicados/${id}`, 'PATCH', input);
}

// Fechas y horas del formulario de turnos: texto AAAA-MM-DD y HH:MM en hora local, sin dependencias de calendario.
const two = (value: number) => String(value).padStart(2, '0');
export const dateText = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const timeText = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
/** Devuelve la fecha local o null si el texto no es una fecha real (rechaza 2026-02-31). */
export function parseLocal(date: string, time = '00:00'): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const h = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!d || !h) return null;
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], h[1], h[2]].map(Number) as [number, number, number, number, number];
  const result = new Date(year, month - 1, day, hour, minute);
  const same = result.getFullYear() === year && result.getMonth() === month - 1 && result.getDate() === day
    && result.getHours() === hour && result.getMinutes() === minute;
  return same ? result : null;
}
