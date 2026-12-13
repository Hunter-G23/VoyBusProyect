PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuario (
 id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, correo TEXT UNIQUE COLLATE NOCASE,
 password_hash TEXT, rol TEXT NOT NULL CHECK(rol IN ('pasajero','conductor','administrador')),
 activo INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0,1)), creado_en TEXT NOT NULL,
 sesion_version INTEGER NOT NULL DEFAULT 0,
 idioma TEXT NOT NULL DEFAULT 'es' CHECK(idioma IN ('es','en')),
 telefono TEXT UNIQUE, google_sub TEXT UNIQUE,
 google_auto_link INTEGER NOT NULL DEFAULT 1 CHECK(google_auto_link IN (0,1))
);
CREATE TABLE IF NOT EXISTS usuario_admin_evento (
 id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL, admin_id INTEGER NOT NULL,
 accion TEXT NOT NULL CHECK(accion IN ('creacion','actualizacion')),
 anterior TEXT, nuevo TEXT NOT NULL, fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS linea (
 id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL, activa INTEGER NOT NULL DEFAULT 1 CHECK(activa IN (0,1)),
 color TEXT, color_texto TEXT, electrica INTEGER NOT NULL DEFAULT 0 CHECK(electrica IN (0,1)),
 estado TEXT NOT NULL DEFAULT 'activa' CHECK(estado IN ('activa','inactiva','temporal')), fuente TEXT,
 modo_estado TEXT NOT NULL DEFAULT 'manual' CHECK(modo_estado IN ('auto','manual'))
);
CREATE TABLE IF NOT EXISTS recorrido (
 id INTEGER PRIMARY KEY, linea_id INTEGER NOT NULL REFERENCES linea(id), nombre TEXT NOT NULL,
 sentido TEXT NOT NULL, origen TEXT NOT NULL, destino TEXT NOT NULL, activo INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0,1)),
 codigo TEXT, variante INTEGER NOT NULL DEFAULT 0 CHECK(variante IN (0,1))
);
CREATE TABLE IF NOT EXISTS paradero (
 id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL,
 latitud REAL NOT NULL CHECK(latitud BETWEEN -90 AND 90), longitud REAL NOT NULL CHECK(longitud BETWEEN -180 AND 180),
 activo INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0,1))
);
CREATE TABLE IF NOT EXISTS recorrido_paradero (
 id INTEGER PRIMARY KEY, recorrido_id INTEGER NOT NULL REFERENCES recorrido(id),
 paradero_id INTEGER NOT NULL REFERENCES paradero(id), posicion INTEGER NOT NULL CHECK(posicion > 0),
 vigente INTEGER NOT NULL DEFAULT 1 CHECK(vigente IN (0,1))
);
CREATE TABLE IF NOT EXISTS vehiculo (
 id INTEGER PRIMARY KEY, patente TEXT NOT NULL UNIQUE, codigo_vinculacion TEXT NOT NULL UNIQUE,
 activo INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0,1)),
 estado_operativo TEXT NOT NULL DEFAULT 'operativo' CHECK(estado_operativo IN ('operativo','con_falla','fuera_de_servicio'))
);
CREATE TABLE IF NOT EXISTS servicio (
 id INTEGER PRIMARY KEY, vehiculo_id INTEGER NOT NULL REFERENCES vehiculo(id), conductor_id INTEGER NOT NULL REFERENCES usuario(id),
 recorrido_id INTEGER NOT NULL REFERENCES recorrido(id), estado TEXT NOT NULL CHECK(estado IN ('activo','finalizado')),
 ultima_posicion INTEGER NOT NULL DEFAULT 0 CHECK(ultima_posicion >= 0), inicio TEXT NOT NULL, fin TEXT,
 turno_id INTEGER REFERENCES turno(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS servicio_vehiculo_activo ON servicio(vehiculo_id) WHERE estado='activo';
CREATE UNIQUE INDEX IF NOT EXISTS servicio_conductor_activo ON servicio(conductor_id) WHERE estado='activo';
CREATE TABLE IF NOT EXISTS vinculo_viaje (
 id INTEGER PRIMARY KEY, pasajero_id INTEGER NOT NULL REFERENCES usuario(id), servicio_id INTEGER NOT NULL REFERENCES servicio(id),
 estado TEXT NOT NULL CHECK(estado IN ('activo','cerrado')), inicio TEXT NOT NULL, fin TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS vinculo_pasajero_activo ON vinculo_viaje(pasajero_id) WHERE estado='activo';
CREATE INDEX IF NOT EXISTS vinculo_servicio ON vinculo_viaje(servicio_id);
CREATE TABLE IF NOT EXISTS solicitud_parada (
 id INTEGER PRIMARY KEY, vinculo_id INTEGER NOT NULL REFERENCES vinculo_viaje(id), destino_id INTEGER NOT NULL REFERENCES recorrido_paradero(id),
 clave_idempotencia TEXT NOT NULL, estado TEXT NOT NULL CHECK(estado IN ('pendiente','reconocida','atendida','cancelada','expirada')),
 creada_en TEXT NOT NULL, actualizada_en TEXT NOT NULL, UNIQUE(vinculo_id,clave_idempotencia)
);
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_vinculo_activa ON solicitud_parada(vinculo_id) WHERE estado IN ('pendiente','reconocida');
CREATE TABLE IF NOT EXISTS evento_solicitud (
 id INTEGER PRIMARY KEY, solicitud_id INTEGER NOT NULL REFERENCES solicitud_parada(id), actor_id INTEGER REFERENCES usuario(id),
 estado_anterior TEXT, estado_nuevo TEXT NOT NULL, fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS aviso_espera (
 id INTEGER PRIMARY KEY, pasajero_id INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
 paradero_id INTEGER NOT NULL REFERENCES paradero(id), linea_id INTEGER REFERENCES linea(id),
 estado TEXT NOT NULL CHECK(estado IN ('activo','atendido','cancelado','expirado')),
 creado_en TEXT NOT NULL, vence_en TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS aviso_pasajero_activo ON aviso_espera(pasajero_id) WHERE estado='activo';
CREATE TABLE IF NOT EXISTS post_idempotencia (
 usuario_id INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE, operacion TEXT NOT NULL,
 clave TEXT NOT NULL, huella TEXT NOT NULL, respuesta TEXT NOT NULL,
 PRIMARY KEY(usuario_id,operacion,clave)
);
CREATE TABLE IF NOT EXISTS posicion_vehiculo (
 id INTEGER PRIMARY KEY, servicio_id INTEGER NOT NULL REFERENCES servicio(id),
 latitud REAL NOT NULL CHECK(latitud BETWEEN -90 AND 90), longitud REAL NOT NULL CHECK(longitud BETWEEN -180 AND 180), medida_en TEXT NOT NULL,
 origen TEXT NOT NULL DEFAULT 'gps' CHECK(origen IN ('simulacion','gps'))
);
CREATE INDEX IF NOT EXISTS posicion_vehiculo_servicio_medida ON posicion_vehiculo(servicio_id, medida_en);
CREATE TABLE IF NOT EXISTS favorito (
 id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuario(id), linea_id INTEGER NOT NULL REFERENCES linea(id),
 recorrido_id INTEGER REFERENCES recorrido(id), creado_en TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS favorito_linea_unico ON favorito(usuario_id,linea_id) WHERE recorrido_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS favorito_recorrido_unico ON favorito(usuario_id,linea_id,recorrido_id) WHERE recorrido_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS usuario_foto (
 usuario_id INTEGER PRIMARY KEY REFERENCES usuario(id), tipo TEXT NOT NULL CHECK(tipo IN ('image/jpeg','image/png')),
 datos BLOB NOT NULL CHECK(length(datos)<=524288), actualizada_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS preferencia_notificacion (
 usuario_id INTEGER NOT NULL REFERENCES usuario(id), tipo TEXT NOT NULL CHECK(tipo IN ('estado_linea_favorita','solicitud')),
 activa INTEGER NOT NULL CHECK(activa IN (0,1)), PRIMARY KEY(usuario_id,tipo)
);
CREATE TABLE IF NOT EXISTS linea_estado_evento (
 id INTEGER PRIMARY KEY, linea_id INTEGER NOT NULL REFERENCES linea(id),
 estado_anterior TEXT NOT NULL CHECK(estado_anterior IN ('activa','inactiva','temporal')),
 estado_nuevo TEXT NOT NULL CHECK(estado_nuevo IN ('activa','inactiva','temporal')),
 admin_id INTEGER NOT NULL REFERENCES usuario(id), fecha TEXT NOT NULL,
 modo_anterior TEXT CHECK(modo_anterior IN ('auto','manual')),
 modo_nuevo TEXT CHECK(modo_nuevo IN ('auto','manual'))
);
CREATE INDEX IF NOT EXISTS linea_estado_evento_linea ON linea_estado_evento(linea_id,id);
CREATE TABLE IF NOT EXISTS reporte (
 id INTEGER PRIMARY KEY, usuario_id INTEGER REFERENCES usuario(id) ON DELETE SET NULL,
 tipo TEXT NOT NULL CHECK(tipo IN ('error','sugerencia','otro')),
 mensaje TEXT NOT NULL CHECK(length(mensaje) BETWEEN 10 AND 1000),
 plataforma TEXT, version_app TEXT, creado_en TEXT NOT NULL,
 estado TEXT NOT NULL DEFAULT 'nuevo' CHECK(estado IN ('nuevo','revisado'))
);
CREATE TABLE IF NOT EXISTS turno (
 id INTEGER PRIMARY KEY, conductor_id INTEGER NOT NULL REFERENCES usuario(id),
 vehiculo_id INTEGER NOT NULL REFERENCES vehiculo(id), recorrido_id INTEGER NOT NULL REFERENCES recorrido(id),
 inicio TEXT NOT NULL, fin TEXT NOT NULL CHECK(fin > inicio),
 estado TEXT NOT NULL DEFAULT 'programado' CHECK(estado IN ('programado','en_curso','completado','cancelado')),
 creado_por INTEGER NOT NULL REFERENCES usuario(id), creado_en TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS turno_conductor_inicio ON turno(conductor_id, inicio);
CREATE INDEX IF NOT EXISTS turno_vehiculo_inicio ON turno(vehiculo_id, inicio);
CREATE TABLE IF NOT EXISTS incidencia (
 id INTEGER PRIMARY KEY, vehiculo_id INTEGER NOT NULL REFERENCES vehiculo(id),
 conductor_id INTEGER NOT NULL REFERENCES usuario(id), servicio_id INTEGER REFERENCES servicio(id),
 tipo TEXT NOT NULL CHECK(tipo IN ('falla_mecanica','accidente','congestion','desvio','aseo','otro')),
 gravedad TEXT NOT NULL CHECK(gravedad IN ('baja','media','alta')),
 descripcion TEXT NOT NULL DEFAULT '' CHECK(length(descripcion) <= 500),
 estado TEXT NOT NULL DEFAULT 'abierta' CHECK(estado IN ('abierta','resuelta')),
 creada_en TEXT NOT NULL, resuelta_en TEXT, resuelta_por INTEGER REFERENCES usuario(id)
);
CREATE INDEX IF NOT EXISTS incidencia_vehiculo_estado ON incidencia(vehiculo_id, estado);
CREATE TABLE IF NOT EXISTS comunicado (
 id INTEGER PRIMARY KEY, titulo TEXT NOT NULL CHECK(length(titulo) BETWEEN 3 AND 80),
 mensaje TEXT NOT NULL CHECK(length(mensaje) BETWEEN 10 AND 500),
 audiencia TEXT NOT NULL CHECK(audiencia IN ('todos','pasajeros','conductores')),
 linea_id INTEGER REFERENCES linea(id), activo INTEGER NOT NULL DEFAULT 1 CHECK(activo IN (0,1)),
 inicio TEXT NOT NULL, fin TEXT, creado_por INTEGER NOT NULL REFERENCES usuario(id), creado_en TEXT NOT NULL
);
