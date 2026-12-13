# Modelo relacional de VoyBus · Entrega 3

Versión que acompaña a la ERS 3.2 del 9 de diciembre de 2026. La fuente es `backend/src/database/schema.sql`. `backend/src/database/migrate.js` agrega columnas a bases existentes con `add()` y crea un índice único parcial y tres triggers. La imagen para la presentación es [modelo-relacional.png](modelo-relacional.png). Agrupa las 22 tablas por módulo de la rúbrica con los colores de la paleta.

## Diagrama fuente

```mermaid
erDiagram
    usuario {
        int id PK
        text nombre
        text correo UK "opcional, NOCASE"
        text password_hash "opcional, scrypt"
        text rol "pasajero|conductor|administrador"
        int activo "0/1"
        text creado_en
        int sesion_version
        text idioma "es|en"
        text telefono UK "opcional, E.164"
        text google_sub UK "opcional"
        int google_auto_link "0/1"
    }
    usuario_admin_evento {
        int id PK
        int usuario_id "sin FK declarada"
        int admin_id "sin FK declarada"
        text accion "creacion|actualizacion"
        text anterior "JSON opcional"
        text nuevo "JSON"
        text fecha
    }
    linea {
        int id PK
        text codigo UK
        text nombre
        int activa "0/1"
        text color
        text color_texto
        int electrica "0/1"
        text estado "activa|inactiva|temporal"
        text fuente
        text modo_estado "auto|manual"
    }
    recorrido {
        int id PK
        int linea_id FK
        text nombre
        text sentido
        text origen
        text destino
        int activo "0/1"
        text codigo
        int variante "0/1"
    }
    paradero {
        int id PK
        text codigo UK
        text nombre
        real latitud "-90..90"
        real longitud "-180..180"
        int activo "0/1"
    }
    recorrido_paradero {
        int id PK
        int recorrido_id FK
        int paradero_id FK
        int posicion "mayor que 0"
        int vigente "0/1"
    }
    vehiculo {
        int id PK
        text patente UK
        text codigo_vinculacion UK "contenido del QR"
        int activo "0/1"
        text estado_operativo "E3: operativo|con_falla|fuera_de_servicio"
    }
    turno {
        int id PK
        int conductor_id FK
        int vehiculo_id FK
        int recorrido_id FK
        text inicio
        text fin "CHECK fin > inicio"
        text estado "programado|en_curso|completado|cancelado"
        int creado_por FK
        text creado_en
    }
    servicio {
        int id PK
        int vehiculo_id FK
        int conductor_id FK
        int recorrido_id FK
        text estado "activo|finalizado"
        int ultima_posicion "mayor o igual que 0"
        text inicio
        text fin
        int turno_id FK "E3, opcional"
    }
    incidencia {
        int id PK
        int vehiculo_id FK
        int conductor_id FK
        int servicio_id FK "opcional"
        text tipo "falla_mecanica|accidente|congestion|desvio|aseo|otro"
        text gravedad "baja|media|alta"
        text descripcion "hasta 500"
        text estado "abierta|resuelta"
        text creada_en
        text resuelta_en
        int resuelta_por FK "opcional"
    }
    posicion_vehiculo {
        int id PK
        int servicio_id FK
        real latitud
        real longitud
        text medida_en
        text origen "gps|simulacion"
    }
    vinculo_viaje {
        int id PK
        int pasajero_id FK
        int servicio_id FK
        text estado "activo|cerrado"
        text inicio
        text fin
    }
    solicitud_parada {
        int id PK
        int vinculo_id FK
        int destino_id FK "recorrido_paradero"
        text clave_idempotencia
        text estado "pendiente|reconocida|atendida|cancelada|expirada"
        text creada_en
        text actualizada_en
    }
    evento_solicitud {
        int id PK
        int solicitud_id FK
        int actor_id FK "opcional"
        text estado_anterior
        text estado_nuevo
        text fecha
    }
    aviso_espera {
        int id PK
        int pasajero_id FK "ON DELETE CASCADE"
        int paradero_id FK
        int linea_id FK "opcional"
        text estado "activo|atendido|cancelado|expirado"
        text creado_en
        text vence_en
    }
    comunicado {
        int id PK
        text titulo "3 a 80"
        text mensaje "10 a 500"
        text audiencia "todos|pasajeros|conductores"
        int linea_id FK "opcional"
        int activo "0/1"
        text inicio
        text fin
        int creado_por FK
        text creado_en
    }
    post_idempotencia {
        int usuario_id PK, FK "ON DELETE CASCADE"
        text operacion PK
        text clave PK
        text huella "SHA-256"
        text respuesta "JSON"
    }
    favorito {
        int id PK
        int usuario_id FK
        int linea_id FK
        int recorrido_id FK "opcional"
        text creado_en
    }
    usuario_foto {
        int usuario_id PK, FK
        text tipo "image/jpeg|image/png"
        blob datos "hasta 524288 bytes"
        text actualizada_en
    }
    preferencia_notificacion {
        int usuario_id PK, FK
        text tipo PK "estado_linea_favorita|solicitud"
        int activa "0/1"
    }
    linea_estado_evento {
        int id PK
        int linea_id FK
        text estado_anterior
        text estado_nuevo
        int admin_id FK
        text fecha
        text modo_anterior
        text modo_nuevo
    }
    reporte {
        int id PK
        int usuario_id FK "opcional, ON DELETE SET NULL"
        text tipo "error|sugerencia|otro"
        text mensaje "10 a 1000"
        text plataforma
        text version_app
        text creado_en
        text estado "nuevo|revisado"
    }

    linea ||--o{ recorrido : tiene
    recorrido ||--o{ recorrido_paradero : ordena
    paradero ||--o{ recorrido_paradero : aparece_en
    vehiculo ||--o{ servicio : opera
    usuario ||--o{ servicio : conduce
    recorrido ||--o{ servicio : ejecuta
    turno |o--o{ servicio : origina
    usuario ||--o{ turno : asignado
    usuario ||--o{ turno : crea
    vehiculo ||--o{ turno : programa
    recorrido ||--o{ turno : cubre
    vehiculo ||--o{ incidencia : registra
    usuario ||--o{ incidencia : informa
    usuario |o--o{ incidencia : resuelve
    servicio |o--o{ incidencia : durante
    servicio ||--o{ posicion_vehiculo : muestrea
    usuario ||--o{ vinculo_viaje : viaja
    servicio ||--o{ vinculo_viaje : lleva
    vinculo_viaje ||--o{ solicitud_parada : solicita
    recorrido_paradero ||--o{ solicitud_parada : destino
    solicitud_parada ||--o{ evento_solicitud : historial
    usuario |o--o{ evento_solicitud : actor
    usuario ||--o{ aviso_espera : avisa
    paradero ||--o{ aviso_espera : en
    linea |o--o{ aviso_espera : espera
    usuario ||--o{ comunicado : publica
    linea |o--o{ comunicado : dirigido_a
    usuario ||--o{ post_idempotencia : registra
    usuario ||--o{ favorito : guarda
    linea ||--o{ favorito : marcada
    recorrido |o--o{ favorito : sentido
    usuario ||--o| usuario_foto : tiene
    usuario ||--o{ preferencia_notificacion : configura
    linea ||--o{ linea_estado_evento : audita
    usuario ||--o{ linea_estado_evento : cambia
    usuario |o--o{ reporte : envia
```

## Entidades por módulo

| Módulo | Tablas | Para qué existen |
| --- | --- | --- |
| ACC · Acceso y cuentas | usuario, usuario_foto, preferencia_notificacion, post_idempotencia, favorito, reporte | usuario guarda los tres roles y los métodos de acceso: correo y contraseña, teléfono y Google. sesion_version invalida tokens. Las demás tablas guardan datos propios del titular: foto, preferencias de aviso, respuestas idempotentes, favoritos y reportes de ayuda. |
| RED · Red de transporte | linea, recorrido, paradero, recorrido_paradero | Red GTFS de Antofagasta. recorrido_paradero es la ocurrencia de un paradero dentro de un recorrido. Permite que un mismo paradero aparezca dos veces y que una solicitud apunte a una visita concreta. |
| VIA · Viaje y solicitud de parada | vinculo_viaje, solicitud_parada, evento_solicitud | El vínculo asocia al pasajero con un servicio, sea por código, cercanía o QR. La solicitud apunta a una ocurrencia futura del recorrido y el evento guarda cada transición con actor y fecha. |
| VEH · Conductor, turnos y vehículos | vehiculo, turno, servicio, incidencia, posicion_vehiculo | turno es la programación del administrador. servicio es la ejecución real y puede nacer de un turno. incidencia registra fallas informadas por el conductor y posicion_vehiculo guarda muestras con origen gps o simulacion. |
| ADM · Administración y auditoría | usuario_admin_evento, linea_estado_evento | Auditoría de cambios de cuentas y del estado publicado de las líneas. |
| NTF · Notificaciones y avisos | aviso_espera, comunicado | El aviso de espera lo crea el pasajero para la bandeja del conductor. El comunicado lo publica el administrador para una audiencia. |

## Relaciones principales

- linea 1:N recorrido 1:N recorrido_paradero N:1 paradero.
- servicio referencia un vehículo, un conductor (usuario) y un recorrido. Desde Entrega 3 también referencia, en forma opcional, el turno que lo originó.
- turno referencia conductor, vehículo, recorrido y al administrador que lo creó. Un turno origina como máximo un servicio en la práctica. El esquema no lo impone con un índice: lo controla el paso de programado a en_curso en la transacción de inicio.
- vinculo_viaje une pasajero y servicio. solicitud_parada pertenece a un vínculo y apunta a una fila de recorrido_paradero. Así el destino queda ligado al recorrido del servicio.
- incidencia referencia vehículo y conductor, el servicio en curso si existía y al administrador que la resolvió.
- comunicado referencia a su creador y, si se dirige a una línea, a esa línea.
- aviso_espera une pasajero, paradero y, en forma opcional, una línea.
- usuario_admin_evento guarda los IDs del usuario y del administrador sin FK declarada. Así la auditoría se conserva aunque cambien las cuentas.

## Integridad

| Mecanismo | Dónde | Qué garantiza |
| --- | --- | --- |
| FK con `PRAGMA foreign_keys = ON` | Todas las referencias declaradas | No hay referencias a filas inexistentes. aviso_espera y post_idempotencia se borran en cascada con el pasajero. reporte pasa a NULL al eliminarse su autor. |
| CHECK de dominio | rol, estados, audiencia, tipo, gravedad, origen y valores 0/1 | Solo se guardan valores conocidos, lo que hace verificables las transiciones de RN05 y RN18. |
| CHECK de rango y largo | coordenadas, posicion > 0, ultima_posicion ≥ 0, título y mensaje de comunicado, descripción ≤ 500, foto ≤ 512 KiB, mensaje de reporte | Datos de entrada acotados también si la validación de la API fallara. |
| CHECK entre columnas | turno: fin > inicio | Un turno no puede terminar antes de comenzar. La duración de 12 h y el no solape se validan en la transacción. |
| UNIQUE | correo (NOCASE), teléfono, google_sub, codigo de línea y paradero, patente, codigo_vinculacion, (vinculo_id, clave_idempotencia) | Correo único (RF21), vehículo identificable por QR (RF43) y solicitudes sin duplicados al reintentar (RF09). |
| Índices únicos parciales | servicio activo por vehículo y por conductor; vínculo activo por pasajero; solicitud pendiente o reconocida por vínculo; aviso activo por pasajero; favorito por usuario y línea, con o sin recorrido; ocurrencia vigente por recorrido y posición (migrate.js) | Las reglas «como máximo uno activo» (RN02, RN03, RN06) se cumplen aun con peticiones concurrentes. |
| Índices de consulta | turno (conductor, inicio) y (vehiculo, inicio); incidencia (vehiculo, estado); posicion_vehiculo (servicio, medida_en); vinculo_viaje (servicio); linea_estado_evento (linea, id) | Búsqueda de solapes de turno, conteos del monitoreo y última posición sin recorrer la tabla completa. |
| Triggers | linea_estado_insert, linea_estado_update y linea_activa_update (migrate.js) | Mantienen coherentes linea.activa y linea.estado. |
| Transacciones en servicios | Inicio y cierre de servicio, turnos, vínculo, solicitud, aviso e idempotencia | Reglas que cruzan tablas: destino futuro del recorrido, ventana de inicio del turno, cierre que expira solicitudes y avisos, y vehículo que vuelve a operativo al resolver su última incidencia. |

## Ajustes desde Entrega 2

El modelo de la ERS 1.0 (11-11-2026) era una propuesta con 11 entidades: Usuario, Linea, Recorrido, Paradero, RecorridoParadero, Vehiculo, Servicio, VinculoViaje, SolicitudParada, EventoSolicitud y PosicionVehiculo. Los cambios fueron:

| Versión | Cambio | Motivo |
| --- | --- | --- |
| 3.0 (17 a 28-11) | usuario agrega correo opcional, telefono, google_sub, google_auto_link, sesion_version e idioma | Ingreso con Google y teléfono (RF19, RF20), revocación de sesión (RF03) e idioma (RF34). |
| 3.0 | linea agrega color, color_texto, electrica, estado, fuente y modo_estado; recorrido agrega codigo y variante; recorrido_paradero agrega vigente | Carga del GTFS real y estado de líneas (RF24, RF36). |
| 3.0 | posicion_vehiculo agrega origen | Distinguir posiciones simuladas (RF23). |
| 3.0 | Nuevas favorito, usuario_foto, preferencia_notificacion, linea_estado_evento y reporte | Favoritos, perfil, avisos, estado auditado y ayuda (RF27–RF37). |
| 3.1 (28-11) | Nuevas aviso_espera, post_idempotencia y usuario_admin_evento | Aviso de espera (RF39), idempotencia de POST (RN17) y auditoría de cuentas (RF18). |
| 3.2 (09-12) | Nuevas turno, incidencia y comunicado | Turnos (RF40), incidencias (RF41) y comunicados (RF45). |
| 3.2 | vehiculo.estado_operativo y servicio.turno_id | Bloquear vehículos fuera de servicio y enlazar el servicio con su turno (RF40, RF41). |
| 3.2 | Índices turno (conductor, inicio), turno (vehiculo, inicio) e incidencia (vehiculo, estado) | Validar solapes y alimentar el monitoreo (RF44). |

RF42 y RF43 no agregan tablas. El GPS del conductor usa posicion_vehiculo con origen gps y el QR codifica vehiculo.codigo_vinculacion. RF44 solo lee las tablas existentes.

## Decisiones que conviene explicar en la presentación

- servicio separa el vehículo físico de cada ejecución. turno separa lo programado de lo ejecutado. Así un turno cancelado o atrasado no deja servicios a medias.
- La solicitud apunta a recorrido_paradero y no a paradero. Esto distingue dos visitas al mismo paradero y permite rechazar destinos ya pasados.
- Los estados «activo» se protegen con índices únicos parciales y no con una tabla aparte. SQLite los aplica dentro de la misma escritura.
- La geometría de los trazados GTFS no está en la base: vive en los datos versionados de backend/src/database/data. Las preferencias de tema, mapa y accesibilidad se guardan en el dispositivo.
