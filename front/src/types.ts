export type User = {
  id: number;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  tiene_contrasena: boolean;
  google: boolean;
  rol: "pasajero" | "conductor" | "administrador";
  idioma?: "es" | "en";
  tiene_foto?: boolean;
  notificaciones?: NotificationPreferences;
};
export type SignedInSession = { token: string; usuario: User };
export type ReportType = 'error' | 'sugerencia' | 'otro';
export type ReportStatus = 'nuevo' | 'revisado';
export type Report = {
  id: number;
  usuario_id: number | null;
  tipo: ReportType;
  mensaje: string;
  plataforma: string | null;
  version_app: string | null;
  creado_en: string;
  estado: ReportStatus;
};
export type LineStatus = "activa" | "inactiva" | "temporal";
export type NotificationType = "estado_linea_favorita" | "solicitud";
export type NotificationPreferences = Record<NotificationType, boolean>;
export type PreferencesPatch = { idioma?: "es" | "en"; notificaciones?: Partial<NotificationPreferences> };
export type Line = {
  id: number; codigo: string; nombre: string;
  color?: string; color_texto?: string; electrica?: boolean | 0 | 1;
  estado?: LineStatus; fuente?: string;
  modo_estado?: 'auto' | 'manual';
};
export type Route = {
  id: number;
  nombre: string;
  sentido: string;
  origen: string;
  destino: string;
  linea?: string;
  codigo?: string;
  variante?: boolean | 0 | 1;
};
export type Stop = {
  id: number;
  paradero_id: number;
  posicion: number;
  codigo: string;
  nombre: string;
  latitud: number;
  longitud: number;
};
export type Link = {
  id: number;
  servicio_id: number;
  recorrido_id: number;
  ultima_posicion: number;
  servicio_estado: string;
  codigo_vinculacion: string;
  patente: string;
  linea: string;
  recorrido: string;
  sentido: string;
};
export type Request = {
  id: number;
  estado: "pendiente" | "reconocida" | "atendida" | "cancelada" | "expirada";
  creada_en: string;
  actualizada_en: string;
  destino_id: number;
  clave_idempotencia?: string;
  paradero: string;
  paradero_codigo: string;
  posicion: number;
  servicio_id: number;
  codigo_vinculacion: string;
  linea: string;
  sentido: string;
};
export type CurrentTrip = { vinculo: Link | null; solicitud: Request | null };
export type WaitNotice = {
  id: number;
  paradero_id: number;
  linea_id: number | null;
  creado_en: string;
  vence_en: string;
};
export type Inbox = {
  servicio: {
    id: number;
    recorrido_id: number;
    ultima_posicion: number;
    codigo_vinculacion: string;
    patente: string;
    linea: string;
    sentido: string;
    recorrido: string;
  } | null;
  solicitudes: Request[];
  avisos: (WaitNotice & { paradero: string; paradero_codigo: string })[];
  paraderos: {
    destino_id: number;
    posicion: number;
    codigo: string;
    nombre: string;
    cantidad: number;
  }[];
};
export type Attempt = { clave_idempotencia: string; destino_id: number };
export type VehiclePosition = {
  latitud: number;
  longitud: number;
  medida_en: string;
  desactualizada: boolean;
};
export type VehicleInCirculation = {
  color?: string;
  color_texto?: string;
  electrica?: Line['electrica'];
  servicio_id: number;
  vehiculo: string;
  linea: string;
  recorrido_id: number;
  sentido: string;
  posicion: VehiclePosition | null;
  simulado?: boolean;
  proximo_paradero_id?: number | null;
};
export type VehiclesResponse = {
  fuente: "simulacion" | "gps";
  generado_en: string;
  vehiculos: VehicleInCirculation[];
};
export type LocalFavorite = { linea_id: number; recorrido_id: number | null };
export type Favorite = { id: number; linea: Line; recorrido: Route | null; creado_en: string };
export type FavoritesResponse = { favoritos: Favorite[] };
export type FavoriteInput = { linea_id: number; recorrido_id?: number | null };
export type ProfilePatch = { nombre: string };
export type PasswordChange = { actual: string; nueva: string; confirmacion: string };
export type PhotoInput = { tipo: "image/jpeg" | "image/png"; datos_base64: string };
export type LineStatusPatch = { estado: LineStatus };
// Section 5 does not specify the history envelope. Narrow it after backend integration.
export type TripHistoryResponse = {
  vinculos: { id: number; linea: string; sentido: string; inicio: string; fin: string | null }[];
  solicitudes: Request[];
};
// Entrega 3 (.orquestar/tareas/entrega3-contrato.md): turnos, estado del vehículo, monitoreo y comunicados.
export type EstadoOperativo = "operativo" | "con_falla" | "fuera_de_servicio";
export type TurnoEstado = "programado" | "en_curso" | "completado" | "cancelado";
export type Turno = {
  id: number; inicio: string; fin: string; estado: TurnoEstado;
  conductor: { id: number; nombre: string };
  vehiculo: { id: number; patente: string; codigo_vinculacion: string; estado_operativo: EstadoOperativo };
  recorrido: { id: number; nombre: string; sentido: string; linea: string; color: string | null };
  servicio_id: number | null;
};
export type IncidenciaTipo = "falla_mecanica" | "accidente" | "congestion" | "desvio" | "aseo" | "otro";
export type Incidencia = {
  id: number; tipo: IncidenciaTipo; gravedad: "baja" | "media" | "alta"; descripcion: string;
  estado: "abierta" | "resuelta"; creada_en: string; resuelta_en: string | null;
  vehiculo: { id: number; patente: string }; conductor: { id: number; nombre: string }; servicio_id: number | null;
};
export type Comunicado = {
  id: number; titulo: string; mensaje: string; audiencia: "todos" | "pasajeros" | "conductores";
  linea: { id: number; codigo: string } | null; activo: boolean; inicio: string; fin: string | null; creado_en: string;
};
export type ServicioMonitor = {
  id: number; inicio: string; turno_id: number | null; conductor: { id: number; nombre: string };
  vehiculo: { id: number; patente: string; codigo_vinculacion: string; estado_operativo: EstadoOperativo };
  linea: { codigo: string; color: string | null }; recorrido: { id: number; nombre: string; sentido: string };
  posicion: { latitud: number; longitud: number; medida_en: string; origen: "gps" | "simulacion" } | null;
  posicion_fresca: boolean; ultima_parada: number; pasajeros: number; solicitudes_activas: number;
};
export type Monitoreo = {
  generado_en: string;
  resumen: {
    servicios_activos: number; vehiculos_operativos: number; vehiculos_con_falla: number; vehiculos_fuera_de_servicio: number;
    incidencias_abiertas: number; solicitudes_activas: number; turnos_hoy: number; turnos_sin_iniciar: number;
  };
  servicios: ServicioMonitor[]; incidencias: Incidencia[]; turnos_atrasados: Turno[];
};
