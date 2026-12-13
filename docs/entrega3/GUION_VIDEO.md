# Guion del video de la entrega 3

Duración objetivo: 9 min 45 s de video, dentro de una exposición total de 15 minutos. Los tiempos son estimados y deben ajustarse tras un ensayo. Al grabar, anotar la marca real de cada ID en la columna «Video mm:ss» de [matriz-trazabilidad.xlsx](matriz-trazabilidad.xlsx).

## Preparación

| Punto | Detalle |
| --- | --- |
| Versión | Commit de entrega con RF40–RF45. Mostrar rama y hash en la primera toma. |
| Base | Base nueva con migración y seed, según README.md. El seed crea turnos, una incidencia abierta y una resuelta, y dos comunicados. |
| Servidores | API con `SIMULAR_GPS=true` y web de Expo, con los comandos del README. |
| Cuentas | Las de la sección «Cuentas demo» del README: `pasajero@example.test`, `conductor@example.test` y `admin@example.test`, con la contraseña indicada ahí. Para el registro, usar un correo nuevo de `example.test`. |
| Navegador A | Pasajero y, más tarde, administrador. Mitad izquierda de la pantalla. |
| Navegador B | Conductor, en otro perfil o en ventana privada para no compartir la sesión. Mitad derecha. En DevTools › Sensors, fijar una ubicación sobre el recorrido del turno del conductor. Decirlo en el video: es una ubicación de prueba. |
| QR | Si hay un teléfono con Expo Go en la misma red, iniciar sesión como pasajero y escanear el QR desde la pantalla B. Si no, escribir el código en el navegador A y declararlo. |
| Antes de grabar | Cerrar notificaciones del sistema, ampliar el zoom del navegador al 110 % y ensayar una vez completa. |

## Guion

| Tiempo | Navegador | Acción | IDs | Qué decir y qué limitación declarar |
| --- | --- | --- | --- | --- |
| 00:00–00:25 | A | Portada con nombre, rama y commit. Abrir la app como visitante. | — | Datos de demostración, GTFS de Antofagasta de 2025 (vencido) y posiciones simuladas salvo la del conductor. |
| 00:25–01:05 | A | Registrar un pasajero nuevo. Mostrar un error de campo. Cerrar sesión e ingresar con la cuenta nueva. | RF01, RF02, RF03, RF21 | Google y teléfono existen (RF19, RF20) pero en la demo funcionan en modo dev. No se probaron con credenciales reales. |
| 01:05–01:45 | A | Líneas: buscar una línea, abrir sus recorridos de ida y vuelta y la lista ordenada de paraderos. Guardar la línea como favorita. | RF04, RF05, RF06, RF27 | El catálogo avisa la vigencia del GTFS y el desvío de la 129. |
| 01:45–02:25 | A | Mapa: micros por franja de zoom, filtro por línea, trazado del recorrido y llegadas en un paradero. Leer el comunicado vigente para pasajeros. | RF07, RF23, RF24, RF25, RF45 | Las micros simuladas indican su origen. «Mi ubicación» (RF26) queda parcial: falta la prueba en iPhone. |
| 02:25–03:25 | B | Ingresar como conductor. Ver los turnos de hoy y de mañana e iniciar el servicio desde el turno vigente. Aceptar el permiso de ubicación. Mostrar el comunicado para conductores. | RF02, RF40, RF13, RF42, RF45 | La ubicación viene del sensor de prueba del navegador. Falta un recorrido real con el teléfono del conductor. |
| 03:25–03:45 | B | Tocar «Mostrar QR». | RF43 | El QR contiene el código de vinculación del vehículo y no reemplaza el ingreso del pasajero. |
| 03:45–04:25 | A (o teléfono) | Mi viaje › Vincular: escanear el QR o escribir el código. Confirmar micro y línea. | RF43, RF08 | Si se escribió el código: el escaneo con cámara está implementado y falta probarlo en teléfono. Mencionar que también se puede vincular por cercanía (RF38). |
| 04:25–05:05 | A y B | El pasajero elige un paradero futuro y solicita parada. Mostrar el comprobante con su ID. En B aparece la misma solicitud con el mismo ID en la bandeja. | RF09, RF10, RF14 | Pendiente significa guardada en el servidor, no que el conductor la vio. La bandeja consulta cada pocos segundos. La propagación ≤ 7 s (RNF03) no está medida formalmente. |
| 05:05–05:45 | B y A | El conductor reconoce la solicitud y A muestra «Reconocida» con su aviso dentro de la app. Avanzar al siguiente paradero y marcarla Atendida. | RF15, RF13, RF37 | Los avisos locales se ven dentro de la app web. La entrega como notificación del teléfono (RF37) no está probada. No hay push remoto. |
| 05:45–06:15 | A | Tocar «Me bajé» con confirmación. Mostrar el historial en Perfil. | RF12, RF28, RN16 | La doble verificación pide confirmar antes de lo irreversible. |
| 06:15–06:45 | B | Estado del vehículo: informar «con falla», con tipo y gravedad. Ver la incidencia en «Mis incidencias». | RF41 | Volver a operativo no cierra la incidencia. Solo la cierra el administrador. |
| 06:45–07:05 | A | Cerrar la sesión del pasajero e ingresar como administrador. | RF03, RF22 | La sesión de administrador dura 60 minutos. La de pasajero y conductor, 30 días. |
| 07:05–07:50 | A | Monitoreo: resumen, servicio activo con posición de origen GPS y fresca, la incidencia recién creada y el turno atrasado del seed. Resolver la incidencia y ver el vehículo de nuevo operativo. | RF44, RF41 | El monitoreo se actualiza al consultar. No hay alertas push. |
| 07:50–08:30 | A | Turnos: crear un turno para conductor2. Intentar uno solapado y mostrar el rechazo. Cancelar un turno programado. | RF40 | Las reglas de solape y duración máxima de 12 h se validan en el servidor. |
| 08:30–09:00 | A | Recorrer rápido Vehículos (con el QR del vehículo), Red, Usuarios y Estado de líneas con su auditoría. | RF16, RF17, RF18, RF36 | Mostrar el resumen de confirmación y el Deshacer de una desactivación. |
| 09:00–09:25 | A y B | Publicar un comunicado para conductores y verlo aparecer en la bandeja de B. Luego cerrar el servicio en B y ver el turno completado en Monitoreo. | RF45, RF13, RF40, RF44 | Integración entre roles en vivo. |
| 09:25–09:45 | — | Cierre: 42 de 45 RF completos y 3 parciales (RF26, RF35, RF37). Mencionar lo pendiente. | — | Pendiente: prueba en iPhone, lector de pantalla, credenciales reales de proveedores, medición de solicitudes en RNF03 y HTTPS en un despliegue (RNF02). |

## Fuera del video

- Vínculo por cercanía (RF38) y aviso de espera (RF39). Requieren una ubicación de prueba a menos de 40 m de una micro o a menos de 60 m de un paradero. Si sobra tiempo en el ensayo, agregar 30 s en Mi viaje y en el paradero con el sensor de DevTools, y declarar que la ubicación es de prueba.
- Cuenta y acceso, privacidad, ayuda, tema, idioma y accesibilidad (RF29–RF35). Se pueden mostrar en la presentación con capturas.

## Después de grabar

1. Completar la columna «Video mm:ss» de la matriz con las marcas reales.
2. Subir el video, verificar que los evaluadores tengan acceso y agregar el enlace en la presentación. El enlace todavía no existe.
3. Confirmar que el hash mostrado en la portada coincide con el entregado.
