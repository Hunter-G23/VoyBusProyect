Universidad Católica del Norte

Desarrollo de Soluciones Móviles · Segundo semestre de 2026

# Especificación de requisitos de software de VoyBus

Entrega 3

Esta ERS especifica cómo VoyBus permite consultar la red de micros de Antofagasta, seguir posiciones simuladas o enviadas por el conductor, vincularse a una micro por código, cercanía o QR y avisar que se espera en el paradero. Incluye la operación del conductor con turnos y estado del vehículo, la administración con monitoreo y comunicados, el perfil y la evidencia de implementación.

| Control | Valor |
| --- | --- |
| Versión y fecha | 3.2 · 13 de diciembre de 2026 |
| Equipo según README | Juan Gomez y Benjamin Gutierrez |
| Profesor y ayudante según plantilla | José Benítez Rojas · Diego Cortés |
| Estado del documento | Especificación de Entrega 3 |
| Estado de implementación | Según matriz de estado y evidencia |
| Alcance de esta versión | 45 requisitos funcionales y 9 no funcionales |

### Estado de implementación

Implementado indica código y una prueba pertinente en el repositorio. Parcial indica alcance incompleto o evidencia insuficiente. Pendiente indica una función o medición todavía sin implementar. Las menciones a pruebas identifican casos del repositorio.

| ID | Estado | Evidencia |
| --- | --- | --- |
| RF01 | Implementado | integration.test.js: alta, normalización y concurrencia; auth.spec.ts: registro e ingreso |
| RF02 | Implementado | integration.test.js: tres roles, credenciales uniformes, token vencido y permisos |
| RF03 | Implementado | integration.test.js: «Sesión web usa cookie HttpOnly y cierre de sesión la elimina» y v2.test.js: «B-fix 4 logout revoca bearer y cookie y permite ausencia de sesión» |
| RF04 | Implementado | integration.test.js: catálogo activo, todas=1 y recuperación; lines.spec.ts: búsqueda y estados |
| RF05 | Implementado | integration.test.js: ida/vuelta, IDs, línea desconocida y lista vacía; v2.test.js: variantes ordenadas |
| RF06 | Implementado | integration.test.js: orden, ocurrencias, coordenadas y recorrido inexistente; lines.spec.ts: salto a Mapa |
| RF07 | Implementado | rf07.test.js: «RF07 devuelve la última muestra fresca y el contrato público sin datos personales» y map.spec.ts: «map renders canvas and an accessible vehicle list» |
| RF08 | Implementado | integration.test.js: «RF08 crea vínculo persistente, idempotente y no permite cambiarlo»; voybus.spec.ts: vínculo y código inválido |
| RF09 | Implementado | integration.test.js: destino pasado o ajeno, doble toque y respuesta perdida; voybus.spec.ts: reintento |
| RF10 | Implementado | integration.test.js: propietario y estados persistidos; voybus.spec.ts: comprobante y recuperación |
| RF11 | Implementado | viaje-conductor.test.js: titularidad y transición pendiente → cancelada; trip.spec.ts: confirmación y comprobante en Mi viaje. |
| RF12 | Implementado | viaje-conductor.test.js: cierre idempotente e historial; trip.spec.ts: Me bajé, bloqueo con solicitud activa y retorno a Vincular. |
| RF13 | Implementado | viaje-conductor.test.js: opciones libres, conflictos, avance y cierre transaccional; voybus.spec.ts: inicia, avanza y confirma el cierre. |
| RF14 | Implementado | integration.test.js: «RF14 muestra mismo ID, agrupa por destino y omite datos personales»; voybus.spec.ts: bandeja |
| RF15 | Implementado | viaje-conductor.test.js: titularidad, transiciones y comprobante; voybus.spec.ts: Reconocida y Atendida en la bandeja. |
| RF16 | Implementado | admin.test.js: altas, edición, desactivación y secuencias que conservan ocurrencias referenciadas. Pantalla Red del administrador. |
| RF17 | Implementado | admin.test.js: registro, edición y desactivación con historial; admin.spec.ts: vehículo duplicado en pantalla Vehículos. |
| RF18 | Implementado | admin.test.js: alta, revocación y auditoría de rol; admin.spec.ts: crear conductor, confirmar desactivación y Deshacer. |
| RF19 | Implementado | auth-providers.test.js: «Google vincula el correo, invalida clave y sesión, y rechaza otro sub» y «publica proveedores disponibles y crea un pasajero de Google una sola vez» |
| RF20 | Implementado | auth-providers.test.js: «SMS dev normaliza, verifica una vez, registra y vuelve a la misma cuenta» y «Twilio Verify inicia y verifica por REST sin imprimir el código»; auth.spec.ts: envío dev |
| RF21 | Implementado | integration.test.js: «RF01 correo repetido y altas concurrentes dejan una sola cuenta» y auth-providers.test.js: vínculo por correo |
| RF22 | Implementado | auth-providers.test.js: «renueva según el rol y expone X-Session-Token a CORS»; integration.test.js: rechazo de tokens vencidos; voybus.spec.ts: reapertura |
| RF23 | Implementado | mapTraffic.test.js: «mapa GTFS expone coordenadas GeoJSON e IDs reales y simula 4 buses por línea»; rf07.test.js: escritura cada cinco segundos; map.spec.ts: franjas de zoom |
| RF24 | Implementado | gtfs.test.js: «trazado GTFS conserva esquinas y queda a 5 m o menos del original»; mapLayers.spec.ts: «traza rutas con geometría y colores GTFS» |
| RF25 | Implementado | map.spec.ts: «buses appear by zoom band with fade and stay visible when a line filter pins them» y «map filters by future service ID and draws only the selected vehicle route» |
| RF26 | Implementado | ubicacion.spec.ts: permiso aceptado y denegado, GPS apagado, centrado y posición fuera de Antofagasta en móvil y escritorio web. |
| RF27 | Implementado | favorites.spec.ts: «device favorites remind once and sync to the passenger account» y v2.test.js: favoritos propios e idempotentes |
| RF28 | Implementado | profile.spec.ts: «each profile option opens a separate screen and Back returns to the menu» y pruebas de foto y contraseña; v2.test.js: historial propio |
| RF29 | Implementado | ProfileAccount.tsx y perfil.test.js: vincular Google, verificar teléfono y correo, proteger último método y revocar sesiones. profile.spec.ts abre Cuenta y acceso. |
| RF30 | Implementado | AccessibilitySettings.tsx y preferences.tsx; profile.spec.ts: visitante abre Mapa y accesibilidad y cambia el tamaño del texto. |
| RF31 | Implementado | Privacidad y datos (ProfileAccount.tsx); perfil.test.js: exportación propia, borrado de historial cerrado y eliminación condicionada de cuenta. |
| RF32 | Implementado | profile.spec.ts: Ayuda envía reporte con API simulada; perfil.test.js: envíos reales de prueba, cuota y revisión administrativa. |
| RF33 | Implementado | profile.spec.ts: «profile edits name and persists language/theme; wrong password keeps session» y prueba de visitante; a11y.spec.ts: contraste |
| RF34 | Implementado | profile.spec.ts: persistencia de idioma y tema; v2.test.js: «v2 preferencias valida idioma y tipos booleanos y conserva opciones no editadas» |
| RF35 | Parcial | a11y.spec.ts: objetivos táctiles, foco y movimiento reducido; trip.spec.ts: semántica de pasos. Falta validación nativa de RNF05 |
| RF36 | Implementado | admin.spec.ts: «administrator confirms status changes and sees the audit actor»; v2.test.js: modos, auditoría y permisos |
| RF37 | Parcial | v2.test.js: «v2 preferencias valida idioma y tipos booleanos y conserva opciones no editadas»; Preferencias en Perfil. Prueba nativa de entrega sin localizar |
| RF38 | Implementado | Mi viaje, Trip.tsx; viaje-conductor.test.js: posiciones frescas a 30 m, rechazo por distancia, antigüedad y precisión, y límite de intentos. |
| RF39 | Implementado | Mapa y Bandeja; viaje-conductor.test.js: aviso a 50 m, unicidad, consulta, filtrado, atención, vencimiento y cancelación. |
| RF40 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RF41 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RF42 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RF43 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RF44 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RF45 | Implementado | backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts |
| RNF01 | Implementado | integration.test.js: firma, vencimiento, roles y cookie; auth-providers.test.js: renovación y límites de SMS. |
| RNF02 | Implementado | integration.test.js: respuestas sin secretos; auth-providers.test.js: Twilio sin registrar el código; https.test.js: en producción HTTP recibe 426 y HTTPS agrega HSTS. |
| RNF03 | Implementado | RNF03-carga.md (13-12-2026): p95 máximo 423,99 ms, crear solicitud 65,50 ms y leer 29,96 ms con cero errores; propagación a la bandeja de 5,08 s como máximo. |
| RNF04 | Implementado | integration.test.js: reintentos concurrentes, restricciones y reinicio real; migration.test.js: migración repetible. |
| RNF05 | Parcial | a11y.spec.ts: contraste, controles de 48, foco y movimiento reducido. P18 pendiente en teléfono. |
| RNF06 | Implementado | front/src/api.ts: cancelación a los 10 s; voybus.spec.ts: envío incierto y reintento; integration.test.js: respuesta perdida. |
| RNF07 | Implementado | README.md: instalación, entorno, migración, seed, arranque, pruebas y carga; seed.test.js y migration.test.js comprueban repetibilidad. |
| RNF08 | Implementado | backend/src y front/src: módulos de presentación, rutas, servicios y datos; integration.test.js y voybus.spec.ts ejercitan el flujo integrado. |
| RNF09 | Implementado | gtfs.test.js: desviación ≤ 5 m y paraderos a ≤ 40 m de su trazado. |

### Cómo utilizar esta ERS

El flujo de Entrega 2 conserva RF01, RF02, RF04, RF05, RF06, RF08, RF09, RF10 y RF14 como casos base de la demostración integrada.

Las fichas indican precondiciones, validaciones, resultados y criterios de aceptación. Las reglas, el diccionario y la trazabilidad permiten verificar esos criterios contra los contratos y el esquema de SQLite.

## Requisitos por módulo

Los módulos siguen la rúbrica de Entrega 3. Completo significa estado Implementado según la definición del anexo. Parcial indica que falta una verificación declarada.

| Módulo | Requisitos | Total | Completos | Parciales | Brecha declarada |
| --- | --- | --- | --- | --- | --- |
| ACC · Acceso y cuentas | RF01, RF02, RF03, RF19, RF20, RF21, RF22, RF27, RF28, RF29, RF30, RF31, RF32, RF33, RF34, RF35 | 16 | 15/16 | 1 | RF35: falta recorrer los flujos con VoiceOver y TalkBack y texto al 150 % en teléfono (P18). |
| RED · Red de transporte | RF04, RF05, RF06, RF07, RF23, RF24, RF25, RF26 | 8 | 8/8 | 0 | RF26 probado en web con GPS simulado; falta repetirlo en iPhone (P01). |
| VIA · Viaje y solicitud de parada | RF08, RF09, RF10, RF11, RF12, RF38, RF43 | 7 | 7/7 | 0 | Falta probar cercanía y QR en teléfono con cámara y permisos reales. |
| VEH · Conductor, turnos y vehículos | RF13, RF14, RF15, RF17, RF40, RF41, RF42 | 7 | 7/7 | 0 | Falta un recorrido real con el teléfono del conductor enviando GPS (RF42). |
| ADM · Administración de red y operación | RF16, RF18, RF36, RF44 | 4 | 4/4 | 0 | Sin brechas funcionales. El monitoreo se actualiza por consulta, sin push. |
| NTF · Notificaciones y avisos | RF37, RF39, RF45 | 3 | 2/3 | 1 | RF37: falta comprobar la entrega del aviso local en teléfono. No hay push remoto. |
| Total | RF01–RF45 | 45 | 43/45 | 2 | Ningún requisito queda sin implementar. |

| ID | Requisito | Módulo | Estado |
| --- | --- | --- | --- |
| RF01 | Registrar pasajero | ACC | Implementado |
| RF02 | Iniciar sesión con control de rol | ACC | Implementado |
| RF03 | Cerrar sesión | ACC | Implementado |
| RF04 | Consultar líneas de transporte | RED | Implementado |
| RF05 | Consultar recorridos de una línea | RED | Implementado |
| RF06 | Consultar paraderos ordenados de un recorrido | RED | Implementado |
| RF07 | Visualizar vehículos en circulación | RED | Implementado |
| RF08 | Vincular pasajero a un vehículo por código | VIA | Implementado |
| RF09 | Solicitar parada en el recorrido vinculado | VIA | Implementado |
| RF10 | Consultar estado de una solicitud propia | VIA | Implementado |
| RF11 | Cancelar una solicitud pendiente | VIA | Implementado |
| RF12 | Desvincularse de un servicio | VIA | Implementado |
| RF13 | Iniciar y cerrar un servicio | VEH | Implementado |
| RF14 | Consultar solicitudes del servicio como conductor | VEH | Implementado |
| RF15 | Reconocer y atender solicitudes | VEH | Implementado |
| RF16 | Mantener la red de transporte | ADM | Implementado |
| RF17 | Mantener vehículos | VEH | Implementado |
| RF18 | Administrar usuarios y roles | ADM | Implementado |
| RF19 | Ingresar con Google | ACC | Implementado |
| RF20 | Ingresar por teléfono | ACC | Implementado |
| RF21 | Garantizar correo único | ACC | Implementado |
| RF22 | Mantener sesiones por rol | ACC | Implementado |
| RF23 | Actualizar el mapa con GPS simulado | RED | Implementado |
| RF24 | Dibujar trazados GTFS | RED | Implementado |
| RF25 | Filtrar micros por línea | RED | Implementado |
| RF26 | Centrar en mi ubicación | RED | Implementado |
| RF27 | Gestionar favoritos | ACC | Implementado |
| RF28 | Navegar el perfil por subpantallas | ACC | Implementado |
| RF29 | Gestionar cuenta y acceso | ACC | Implementado |
| RF30 | Configurar mapa y accesibilidad | ACC | Implementado |
| RF31 | Gestionar privacidad y datos | ACC | Implementado |
| RF32 | Consultar ayuda y enviar reportes | ACC | Implementado |
| RF33 | Elegir tema claro u oscuro | ACC | Implementado |
| RF34 | Elegir español o inglés | ACC | Implementado |
| RF35 | Usar controles accesibles | ACC | Parcial |
| RF36 | Administrar el estado de líneas | ADM | Implementado |
| RF37 | Configurar avisos locales | NTF | Parcial |
| RF38 | Subirse a la micro por cercanía | VIA | Implementado |
| RF39 | Avisar que espero en el paradero | NTF | Implementado |
| RF40 | Asignar y consultar turnos | VEH | Implementado |
| RF41 | Registrar estado del vehículo e incidencias | VEH | Implementado |
| RF42 | Enviar la ubicación GPS del conductor | VEH | Implementado |
| RF43 | Vincular por código QR | VIA | Implementado |
| RF44 | Monitorear la operación | ADM | Implementado |
| RF45 | Publicar comunicados | NTF | Implementado |

## Cambios desde Entrega 2

La línea base es la ERS 1.0 del 11-11-2026 (docs/entrega2/ERS_VoyBus_Entrega2_v1.docx), con 18 RF, 8 RNF y nueve requisitos seleccionados. Las versiones 3.0 y 3.1 son del 28-11-2026 y la 3.2 es de esta fecha. Los motivos se reconstruyen con el historial de git, el registro de decisiones del equipo y las versiones anteriores de la ERS.

| ID | Cambio | Motivo | Impacto | Versión |
| --- | --- | --- | --- | --- |
| RF01 | Las contraseñas se derivan con scrypt asíncrono. bcrypt de factor 12 queda solo para verificar hashes heredados, que se migran en el primer ingreso. | La prueba de carga mostró que bcryptjs bloqueaba el hilo principal: login aislado con p95 de 5795,68 ms. | RNF01 cambia su redacción. Login aislado con p95 de 477,62 ms. | 3.1 |
| RF02 | La sesión fija de 60 minutos pasa a depender del rol (RF22). Se agregan ingreso con Google (RF19) y por teléfono (RF20). | El pasajero y el conductor no deben volver a ingresar en cada viaje. El administrador mantiene una sesión corta. | RN10–RN12, columnas usuario.telefono, google_sub y sesion_version. | 3.0 |
| RF03 | El cierre de sesión revoca el token de inmediato. La 1.0 aceptaba que el token conservara su caducidad. | Corrección de revisión del 17-11-2026: invalidar el token al salir. | usuario.sesion_version; v2.test.js «B-fix 4». | 3.0 |
| RF04–RF06 | El catálogo ficticio L01–L03 se reemplaza por el GTFS Antofagasta20250307: 13 líneas base, variantes y paraderos publicados. Las líneas tienen estado activa, inactiva o temporal. | Demostrar la aplicación con la red real de la ciudad (commit del 17-11-2026). | Columnas de color, estado y variante. La app avisa que el GTFS es de 2025 y que la 129 tiene un desvío. Los CA de RF04–RF06 y RF08 siguen citando los datos ficticios de la 1.0 y se verifican con fixtures de prueba. | 3.0 |
| RF07 | Pasa de propuesta con origen GPS por definir a mapa con posiciones simuladas e identificadas. En 3.2 también recibe la ubicación del conductor. | Rediseño v2 con mapa protagonista. Rúbrica de Entrega 3. | RF23–RF25 y RF42; posicion_vehiculo.origen distingue gps y simulacion. | 3.0 y 3.2 |
| RF08 | El QR figuraba como ampliación posterior. Se agregan el vínculo por cercanía (RF38) y el vínculo por QR (RF43). El código manual se conserva. | Reducir la escritura del código a bordo. La rúbrica de Entrega 3 pide QR. | Mi viaje ofrece tres formas de vincularse con la misma regla RN03. | 3.1 y 3.2 |
| RF09–RF10 | Además de la clave por vínculo, los POST de viaje y conductor admiten Idempotency-Key (RN17). | Reintentos de red sin duplicar operaciones fuera de RF09. | Tabla post_idempotencia. | 3.1 |
| RF11–RF13, RF15 | Pasan de «planificados para después» a implementados. En 3.2, RF13 puede iniciar desde un turno y rechaza vehículos fuera de servicio. | Plan P04–P11 y rúbrica de Entrega 3. | servicio.turno_id; transacciones de cierre que expiran solicitudes y avisos. | 3.1 y 3.2 |
| RF14 | La bandeja incorpora avisos de espera (RF39), turno, estado del vehículo y comunicados para conductores (RF45). | Integrar la operación del conductor en una sola vista. | Contrato GET /api/conductor/servicio/solicitudes ampliado. | 3.1 y 3.2 |
| RF16–RF18 | Pasan a implementados, con confirmación y Deshacer (RN16). En 3.2, RF17 muestra el estado operativo y las incidencias abiertas de cada vehículo. | Plan P12–P16 y rúbrica de Entrega 3. | Auditoría en usuario_admin_evento y linea_estado_evento. | 3.1 y 3.2 |
| RF19–RF37 | Requisitos nuevos de acceso (RF19–RF22), mapa (RF23–RF26), cuenta y preferencias (RF27–RF35), estado de líneas (RF36) y avisos locales (RF37). | Diseño v2 del 17-11-2026 y rediseño v3 del 24-11-2026. | Se agregan 19 RF y las tablas favorito, usuario_foto, preferencia_notificacion, linea_estado_evento y reporte. | 3.0 |
| RF38–RF39 | Nuevos: subirse a la micro por cercanía y avisar que se espera en el paradero. | Contrato de viaje del 28-11-2026. | Tabla aviso_espera e índice único parcial por pasajero. | 3.1 |
| RF40–RF45 | Nuevos: turnos, estado del vehículo e incidencias, GPS del conductor, QR, monitoreo y comunicados. | Rúbrica de Entrega 3, criterios 7 a 10 (.orquestar/tareas/entrega3-contrato.md). | Tablas turno, incidencia y comunicado; columnas vehiculo.estado_operativo y servicio.turno_id. | 3.2 |
| RNF01 | bcrypt de factor 12 pasa a scrypt con migración. Se agregan vigencia por rol y límites de SMS. | Igual que RF01 y RF02. | Mismo método de verificación. | 3.0 y 3.1 |
| RNF03 | Sin cambio de criterio. Se agrega una medición parcial. | Plan P17. | Quedan pendientes las solicitudes y la propagación a la bandeja. | 3.1 |
| RNF05 | Se agregan umbrales de contraste 4,5:1 y 3:1 en ambos temas y el objetivo de uso con texto al 200 % del diseño v2. | El tema oscuro exige comprobar contraste por separado. | a11y.spec.ts lee los tokens de theme.tsx. | 3.0 |
| RNF09 | Nuevo: desviación del trazado ≤ 5 m y paraderos a ≤ 40 m. | El muestreo 1 de cada N desviaba hasta 471 m el 25-11-2026. Se reemplazó por Douglas-Peucker. | gtfs.test.js. | 3.0 |
| RN16–RN17 | Nuevas reglas de doble verificación e idempotencia. | Revisión de UX y reintentos del 28-11-2026. | confirm.tsx y post_idempotencia. | 3.1 |

### Paleta y logo

La paleta 1.0 (docs/entrega2/PALETA.md, verde profundo #12634D sobre marfil) quedó reemplazada en el rediseño v3 del 24-11-2026. En claro se usa Costa y en oscuro, Pulso. Cada tema tiene una variante de alto contraste. Los valores vigentes están en front/src/theme.tsx, que es la única fuente de color de la interfaz; a11y.spec.ts comprueba el contraste. El logo elegido el 28-11-2026 es la «Micro eléctrica» (docs/designs/logo/README.md, front/assets/logo-mark.svg). Los colores GTFS siguen identificando los recorridos.

| Token | Uso | Claro (Costa) | Oscuro (Pulso) | Claro alto contraste | Oscuro alto contraste |
| --- | --- | --- | --- | --- | --- |
| background | Fondo de pantalla | #FFFEFA | #0D191F | #FFFFFF | #050B0E |
| paper | Tarjetas y paneles | #FFFEFA | #19262E | #FFFFFF | #0D181E |
| ink | Texto principal | #122B38 | #F2F5EF | #07141A | #FFFFFF |
| muted | Texto secundario | #4E6167 | #B0BDC3 | #27383E | #D4E0E6 |
| action | Botones y enlaces | #123FC4 | #C8F477 | #0B2A8F | #D6FF8A |
| onAction | Texto sobre acción | #FFFFFF | #0D191F | #FFFFFF | #050B0E |
| actionPressed | Acción presionada | #0D319A | #AEDB5D | #071E6B | #BEEF6B |
| signal | Señal y destacados | #FFD45E | #C8F477 | #FFD45E | #D6FF8A |
| error | Errores y estados negativos | #9B2C2C | #F2A0A0 | #7A1313 | #FFBDBD |
| surface | Fondos suaves | #EDF3EC | #21323C | #E8EFE8 | #16262F |
| edge | Bordes y divisores | #DCE3DE | #2B3C46 | #5A6B70 | #617885 |
| border | Bordes de campos | #738285 | #778A95 | #2E3D42 | #A5B9C4 |
| activeInk / activeSurface | Estado positivo | #135C3F / #E1F3E9 | #A6E8C7 / #1C3A33 | #0B4A30 / #E1F3E9 | #C4F7DD / #122E27 |
| temporaryInk / temporarySurface | Estado de atención | #664703 / #FFF1CD | #F0C58A / #45351E | #4F3500 / #FFF1CD | #FFE0A8 / #382912 |
| inactiveSurface | Fondo de estado negativo | #FBEAEB | #43282E | #FBEAEB | #3A1E24 |
| sea / coral | Ilustraciones | #B2D9D9 / #DE7459 | #152B36 / #E48162 | #B2D9D9 / #DE7459 | #152B36 / #E48162 |

### Colores de los estados de la Entrega 3

Los estados nuevos reutilizan los tokens de estado de línea (RF36), de modo que el mismo color significa lo mismo en toda la app. Cada insignia lleva además su texto, así que el estado no depende solo del color.

| Elemento | Positivo (activeInk sobre activeSurface) | Atención (temporaryInk sobre temporarySurface) | Negativo (error sobre inactiveSurface) |
| --- | --- | --- | --- |
| Estado del vehículo (RF41) | operativo | con_falla | fuera_de_servicio |
| Turno (RF40) | en_curso | programado y turnos atrasados del monitoreo | cancelado; completado usa muted sobre surface |
| Comunicado en administración (RF45) | activo | — | inactivo |
| Comunicado visible al pasajero y al conductor (RF45) | — | Aviso con ícono de megáfono | — |
| Incidencia (RF41, RF44) | resuelta (ícono en action) | — | abierta (ícono en error) |
| Señal GPS en el monitoreo (RF44) | Posición fresca (texto muted) | — | Sin señal o posición vieja (texto error) |

El código QR (RF43) es la única excepción: se dibuja siempre en negro #000000 sobre blanco #FFFFFF, también en el tema oscuro, porque los lectores de QR necesitan ese contraste.

### Aprobaciones del cliente

El repositorio no contiene evidencia de envío ni de respuesta del cliente. docs/entrega2/CORREO_CLIENTE.md es un borrador marcado como no enviado y PALETA.md declara la paleta 1.0 como pendiente de aprobación. El cambio a Costa y Pulso y el logo los decidió el equipo. Ninguno de los cambios de esta tabla cuenta con aprobación del cliente registrada.

| Tema | Versión enviada | Fecha de envío | Respuesta del cliente | Evidencia |
| --- | --- | --- | --- | --- |
| Alcance E2 (nueve RF) y paleta 1.0 | ERS 1.0 y PALETA_VoyBus_v1.pdf | Sin registro | Sin registro | Por adjuntar |
| Alcance E3 (RF19–RF45) | ERS 3.2 | Sin registro | Sin registro | Por adjuntar |
| Paleta Costa/Pulso y logo | theme.tsx y docs/designs/logo | Sin registro | Sin registro | Por adjuntar |

El equipo debe completar esta tabla con los correos reales o dejar declarado que la aprobación está pendiente.

## 1 Contexto y fundamento

### Propósito y problema

VoyBus permite orientarse en la red de transporte público, identificar una micro, consultar sus paraderos y solicitar una parada en el servicio vinculado. La bandeja del conductor muestra las solicitudes de su servicio. La administración puede publicar y auditar el estado de las líneas.

### Usuarios y permisos

| Actor | Responsabilidad |
| --- | --- |
| Visitante | Consultar mapa y red, guardar favoritos en el dispositivo y ajustar tema e idioma. Puede registrarse como pasajero. |
| Pasajero | Vincularse a un servicio por código, cercanía o QR, solicitar parada, consultar comprobante, avisar que espera, leer comunicados y gestionar favoritos y perfil. |
| Conductor | Consultar sus turnos, iniciar y cerrar el servicio, reconocer y atender solicitudes, ver avisos de espera, informar el estado del vehículo, enviar su ubicación y mostrar el QR. |
| Administrador | Mantener red, vehículos y cuentas, publicar el estado de las líneas, asignar turnos, resolver incidencias, monitorear la operación y publicar comunicados. |

### Base documental y técnica

Cliente React Native con Expo y TypeScript para web, Android e iOS. Mapa MapLibre en web y mediante WebView en móvil. API REST con Node.js, Express y SQLite. La referencia de rutas es backend/src/routes/index.js y el esquema está en backend/src/database/schema.sql.

La rama de referencia es codex/rediseno-movilidad. El commit f09ecf7 incorpora Google nativo y One Tap en web. El commit 5f09a99 incorpora al servidor las nuevas operaciones de perfil y reportes. El estado de cada flujo considera su integración y evidencia al 28-11-2026. RF40 a RF45 se integran sobre el commit 9e378dd. La cámara usa expo-camera y el QR se genera con qrcode. Su estado se registra al 09-12-2026 y debe confirmarse con las pruebas indicadas en el commit de entrega.

### Términos utilizados

Línea: servicio comercial de transporte. Recorrido: trazado en un sentido. Ocurrencia de paradero: posición de visita a un paradero dentro de un recorrido. Servicio: ejecución de un recorrido por un vehículo y conductor asignados. Vínculo: asociación temporal de un pasajero con un servicio. ERS: especificación de requisitos de software.

## 2 Alcance de la entrega

La entrega incluye el catálogo y mapa de Antofagasta, el flujo de viaje y espera, la operación del conductor con turnos, estado del vehículo y GPS, favoritos, cuenta, mantenimiento administrativo, monitoreo y comunicados. Los servicios y posiciones de demostración se presentan con su origen identificado.

La asignación de cada RF a los módulos ACC, RED, VIA, VEH, ADM y NTF, con sus totales, está en la sección Requisitos por módulo.

### Nueve requisitos del flujo base

| ID | Requisito | Módulo |
| --- | --- | --- |
| RF01 | Registrar pasajero | Identidad y acceso |
| RF02 | Iniciar sesión con control de rol | Identidad y acceso |
| RF04 | Consultar líneas de transporte | Red de transporte |
| RF05 | Consultar recorridos de una línea | Red de transporte |
| RF06 | Consultar paraderos ordenados de un recorrido | Red de transporte |
| RF08 | Vincular pasajero a un vehículo por código | Viaje y solicitudes |
| RF09 | Solicitar parada en el recorrido vinculado | Viaje y solicitudes |
| RF10 | Consultar estado de una solicitud propia | Viaje y solicitudes |
| RF14 | Consultar solicitudes del servicio como conductor | Operación del conductor |

Quedan fuera del alcance la telemetría instalada en las micros, los pagos, la venta de pasajes, el timbre físico, la optimización de rutas y el push remoto. La ubicación real proviene solo del teléfono del conductor en servicio (RF42). El QR identifica el vehículo y no reemplaza la autenticación del pasajero (RF43).

## 3 Reglas comunes de negocio

### RN01 Identidad

El servidor obtiene identidad y rol de la cuenta activa asociada a una sesión válida. El pasajero accede a sus propios datos y el conductor solo a la bandeja del servicio asignado. El alta pública crea únicamente pasajeros.

### RN02 Servicio activo

Cada vehículo y cada conductor tienen como máximo un servicio activo. La transacción de inicio y dos índices únicos parciales aseguran la regla. El mismo conductor obtiene el servicio vigente al repetir la misma combinación de vehículo y recorrido. Un vehículo ocupado o un conductor en otro servicio recibe conflicto. La secuencia de un recorrido en uso queda protegida. Un servicio iniciado desde un turno toma su vehículo y recorrido y guarda servicio.turno_id. Un vehículo fuera de servicio no inicia servicio ni recibe turnos.

### RN03 Vínculo activo

Cada pasajero tiene como máximo un vínculo activo, respaldado por un índice único parcial. El vínculo referencia el servicio, incluso si luego se reasigna el vehículo. Repetir el vínculo al mismo servicio recupera el actual, y otro servicio produce conflicto mientras el vínculo siga activo. Un pasajero a bordo tampoco puede crear un aviso de espera.

### RN04 Destino válido

Cada solicitud referencia una ocurrencia vigente del recorrido del servicio. En RF09 su posición debe superar la última pasada. En RF13 la bandeja ofrece el siguiente paradero y la API rechaza retrocesos.

### RN05 Estados

RF09 crea solicitudes pendientes. El conductor puede reconocerlas o marcarlas atendidas desde pendiente o reconocida. El titular puede cancelar una pendiente. El cierre del servicio expira las pendientes y reconocidas. Los estados finales no se reabren. RF10 muestra el resultado persistido y las transiciones quedan auditadas.

### RN06 Unicidad y reintentos

Solo hay una solicitud pendiente o reconocida por vínculo y un aviso de espera activo por pasajero. Índices únicos parciales y transacciones respaldan estas reglas y las de servicio y vínculo. Repetir el mismo aviso para el paradero y línea vigentes devuelve el original. Un aviso distinto en conflicto informa el aviso vigente.

### RN07 Confirmación observable

Pendiente indica almacenamiento en el servidor. Reconocida indica confirmación por el conductor y atendida indica que el conductor la marcó como tal. Ningún estado certifica físicamente una detención o descenso.

### RN08 Lectura y conexión

La consulta no modifica el estado. Las listas vacías y los errores se distinguen. Ante pérdida de red no se confirma una solicitud ni se la envía silenciosamente después de que el pasajero abandone el flujo.

### RN09 Tiempo y conservación

Las fechas se generan en el servidor en UTC y se presentan en la zona local. El historial conserva la referencia de cada destino. El borrado de datos propios de RF31 se limita a las condiciones del contrato y preserva las referencias de operación ajenas.

### RN10 Correo y métodos de acceso

El correo normalizado es único sin distinguir mayúsculas. Las cuentas de teléfono pueden no tener correo ni hash. Teléfono E.164 y sub de Google son únicos cuando existen.

### RN11 Vinculación verificada

La vinculación automática con Google exige correo verificado y permitido para vinculación. Conserva la cuenta, anula su contraseña anterior e invalida las sesiones previas. La gestión del último método de acceso se rige por RF29.

### RN12 Vigencia de sesión

Pasajero y conductor tienen vigencia de 30 días y el administrador de 60 minutos. La actividad autenticada renueva según RF22. Logout confirmado y cambio de contraseña incrementan la versión de sesión.

### RN13 Datos del mapa

La aplicación identifica tráfico simulado y estimaciones. El estado automático indica si hay una micro visible en el mapa. Solo un administrador puede fijar manualmente el estado y el cambio queda auditado.

### RN14 Preferencias y propiedad

El tema se conserva por dispositivo y el idioma también en cuenta cuando hay sesión. Los favoritos del visitante se conservan en el dispositivo hasta sincronizarlos de forma idempotente con el titular autenticado.

### RN15 Datos de cuenta y reportes

RF31 exige propiedad y confirmación para exportar o borrar datos según la operación. RF32 admite reportes anónimos y reserva su revisión al administrador. La eliminación del titular desvincula el reporte sin cambiar su contenido.

### RN16 Doble verificación de acciones

Antes de ejecutar una acción irreversible o de alto impacto, la pantalla muestra un resumen del cambio de antes → después y pide confirmación. Eliminar cuenta exige escribir ELIMINAR y, si hay contraseña, ingresarla. Una acción recuperable, como guardar el nombre o quitar un favorito, ofrece Deshacer tras ejecutarse. La reactivación administrativa también se ofrece al desactivar. El aviso de Deshacer anuncia el resultado y dura 7 s por defecto. Evidencia en confirm.tsx y las pruebas trip.spec.ts, admin.spec.ts, favorites.spec.ts y profile.spec.ts.

### RN17 Idempotencia de operaciones

Los POST de viaje y conductor admiten Idempotency-Key. Para el mismo usuario y operación, repetir la clave con el mismo cuerpo devuelve el resultado registrado. Cambiar el cuerpo con la misma clave devuelve 409 CLAVE_REUTILIZADA. La huella y la respuesta se guardan en la misma transacción. RF09 mantiene la clave de solicitud por vínculo para clientes anteriores. viaje-conductor.test.js comprueba la repetición y el conflicto.

### RN18 Operación programada y estado del vehículo

Un turno pertenece a un conductor, un vehículo y un recorrido y no se solapa con otro turno no cancelado del mismo conductor ni del mismo vehículo. Solo los turnos programados se editan o cancelan. El estado operativo del vehículo lo informa el conductor en servicio y cada estado distinto de operativo genera una incidencia. Las incidencias las resuelve el administrador. Los comunicados se muestran según su audiencia, línea y vigencia.

## RF01 Registrar pasajero

Prioridad alta · Implementado

Módulo: Identidad y acceso. Actor: Visitante. Dependencias: Ninguna.

El sistema deberá crear una cuenta de pasajero a partir de nombre, correo, contraseña y confirmación, sin permitir que el solicitante se asigne privilegios.

### Precondiciones y flujo principal

El visitante no necesita sesión. El servicio y la base de datos están disponibles.

El visitante completa el formulario y confirma. La API valida los campos, normaliza el correo, calcula el hash y registra una sola cuenta con rol pasajero. La aplicación informa el éxito y permite ir al inicio de sesión.

### Validaciones y alternativas

- Nombre de 2 a 80 caracteres después de recortar espacios. Correo con formato válido, máximo 254 caracteres, sin espacios externos y normalizado a minúsculas.

- Contraseña de 8 a 64 caracteres, máximo 72 bytes en UTF-8, y confirmación idéntica. Nunca recortar ni transformar la contraseña. Estos límites son una propuesta del equipo.

### Resultado y persistencia

Cuenta persistida con identificador, rol pasajero, estado activo y hash; sin guardar la confirmación ni devolver contraseña o hash.

### Criterios de aceptación

CA01.1  Con datos válidos se crea una cuenta y, al reiniciar el backend, permite iniciar sesión mediante RF02.

CA01.2  Correo inválido, nombre vacío, contraseña fuera de límites o confirmación distinta producen un error de campo y ninguna cuenta.

CA01.3  Repetir el correo, también con mayúsculas, no crea otra cuenta. Dos altas concurrentes dejan una sola fila según RF21.

CA01.4  Enviar rol administrador o conductor se rechaza; la respuesta nunca contiene contraseña ni hash.

### Evidencia para la evaluación

integration.test.js: alta, normalización y concurrencia; auth.spec.ts: registro e ingreso.

## RF02 Iniciar sesión con control de rol

Prioridad alta · Implementado

Módulo: Identidad y acceso. Actor: Pasajero, conductor o administrador. Dependencias: Cuenta activa creada por RF01 o datos de prueba.

El sistema deberá autenticar a un usuario activo mediante correo y contraseña y autorizar sus operaciones según el rol almacenado en el servidor.

### Precondiciones y flujo principal

Existe una cuenta activa con correo y contraseña. Para la demostración, las cuentas de conductor y administrador se preparan con datos de prueba.

El usuario ingresa sus credenciales. La API compara la contraseña con el hash y emite un JWT con identidad, versión de sesión y caducidad. La aplicación dirige a la vista del rol determinado por el servidor.

### Validaciones y alternativas

- El correo se normaliza igual que en RF01. El rol lo determina el servidor y no un selector de la aplicación.

- La vigencia y renovación se rigen por RF22. Token ausente, alterado o vencido devuelve 401. Rol sin autorización devuelve 403.

- Cuenta inexistente, inactiva, sin contraseña o con contraseña incorrecta devuelve el mismo error de credenciales inválidas.

### Resultado y persistencia

Sesión autenticada con datos mínimos del usuario. El token no contiene contraseña ni hash.

### Criterios de aceptación

CA02.1  Cada cuenta válida entra a la vista correspondiente a su rol; la del pasajero recién registrado también funciona.

CA02.2  Contraseña errónea o cuenta inactiva no generan token ni habilitan funciones protegidas.

CA02.3  Un pasajero que llama directamente al recurso del conductor recibe 403, aunque cambie la vista local.

CA02.4  Un token ausente, alterado o vencido recibe 401 y la aplicación solicita autenticación sin perder datos ya persistidos.

### Evidencia para la evaluación

integration.test.js: tres roles, credenciales uniformes, token vencido y permisos.

## RF03 Cerrar sesión

Estado de implementación · Implementado

Identidad y acceso · Usuario autenticado · RF02, RF19 o RF20

### Precondiciones y flujo principal

Desde Perfil, el usuario pulsa Salir. El cliente solicita el cierre, borra su credencial y vuelve al acceso público.

### Validaciones y alternativas

- La API elimina la cookie aun si la sesión ya venció. Con una sesión válida incrementa su versión; sin conexión, el borrado local no acredita revocación en el servidor.

### Resultado y persistencia

Las credenciales anteriores dejan de autorizar cuando el servidor confirma la revocación. El cliente no restaura la credencial borrada.

### Criterios de aceptación

CA03.1  Cerrar sesión, volver a abrir la aplicación y verificar el acceso público. Comprobar que un token anterior devuelve 401 tras confirmar el cierre.

### Evidencia para la evaluación

integration.test.js: «Sesión web usa cookie HttpOnly y cierre de sesión la elimina» y v2.test.js: «B-fix 4 logout revoca bearer y cookie y permite ausencia de sesión».

## RF04 Consultar líneas de transporte

Prioridad alta · Implementado

Módulo: Red de transporte. Actor: Visitante o usuario autenticado. Dependencias: Catálogo de líneas cargado.

El sistema deberá mostrar las líneas activas desde el catálogo del backend, permitiendo identificar y seleccionar una de ellas.

### Precondiciones y flujo principal

Hay conectividad con la API. La consulta pública no exige registro ni permisos de ubicación.

La vista Líneas consulta el catálogo con todas=1 y muestra código, nombre, color y estado. La consulta por defecto devuelve líneas activas ordenadas por código. Al seleccionar una línea se conserva su identificador para RF05.

### Validaciones y alternativas

- La consulta por defecto excluye líneas inactivas. En Líneas el filtro permite consultar los tres estados. Cada código es único y la línea E01 se identifica como eléctrica.

- La lista debe obtenerse de datos persistidos; las opciones escritas únicamente en la pantalla no cumplen el requerimiento.

- Debe diferenciarse una lista vacía de una falla de red. Una falla debe ofrecer reintento sin indicar falsamente que no hay líneas.

### Resultado y persistencia

Línea seleccionada identificada de forma inequívoca o estado vacío/error informado sin alterar el catálogo.

### Criterios de aceptación

CA04.1  Con dos líneas activas y una inactiva, la consulta por defecto devuelve dos. En Líneas se pueden consultar las tres con nombre, código y estado.

CA04.2  Al seleccionar L01, la siguiente consulta usa su ID y muestra sus recorridos, sin mezclar otra línea.

CA04.3  Con catálogo vacío se informa que no hay líneas disponibles y no se produce un cierre inesperado.

CA04.4  Al desconectar la API se muestra error; al restablecerla y reintentar se recupera la lista real.

### Evidencia para la evaluación

integration.test.js: catálogo activo, todas=1 y recuperación; lines.spec.ts: búsqueda y estados.

## RF05 Consultar recorridos de una línea

Prioridad alta · Implementado

Módulo: Red de transporte. Actor: Visitante o usuario autenticado. Dependencias: RF04 y recorridos cargados.

El sistema deberá listar los recorridos activos de una línea seleccionada, distinguiendo su sentido y sus extremos.

### Precondiciones y flujo principal

La línea existe y está activa. El catálogo define recorridos separados para ida y vuelta cuando corresponda.

La vista envía el ID de la línea. La API devuelve recorridos separados por sentido, con extremos, código y distinción de variantes. El detalle conserva el ID seleccionado para RF06.

### Validaciones y alternativas

- La selección debe usar el ID del recorrido, no inferirlo a partir del texto del sentido.

- Línea inexistente o inactiva devuelve 404. Una línea válida sin recorridos activos devuelve lista vacía.

- La ida y la vuelta pueden tener distintos paraderos y distinto orden. No se debe invertir automáticamente una lista para construir la otra.

### Resultado y persistencia

Recorrido seleccionado asociado a la línea consultada, o una explicación de ausencia/error sin datos de otra línea.

### Criterios de aceptación

CA05.1  L01 devuelve sus recorridos R01 de ida y R02 de vuelta con sus extremos; no incluye R03 de L02.

CA05.2  Al seleccionar R02, RF06 consulta R02 y mantiene su sentido.

CA05.3  Línea inexistente/inactiva informa recurso no disponible; una línea sin recorridos muestra estado vacío.

CA05.4  Una falla de API presenta error recuperable y no reemplaza la selección por un recorrido de otra línea.

### Evidencia para la evaluación

integration.test.js: ida/vuelta, IDs, línea desconocida y lista vacía; v2.test.js: variantes ordenadas.

## RF06 Consultar paraderos ordenados de un recorrido

Prioridad alta · Implementado

Módulo: Red de transporte. Actor: Visitante o usuario autenticado. Dependencias: RF05 y asociaciones recorrido paradero.

El sistema deberá mostrar los paraderos de un recorrido activo en su orden de paso, incluyendo identificación y ubicación.

### Precondiciones y flujo principal

El recorrido existe y tiene una secuencia de paraderos persistida. Una ocurrencia identifica la visita de un recorrido a un paradero.

La aplicación consulta el recorrido seleccionado. El backend devuelve sus ocurrencias ordenadas por posición. La vista muestra código, nombre, posición y coordenadas de cada paradero, conservando el ID de la ocurrencia para seleccionar destino.

### Validaciones y alternativas

- La posición es un entero positivo y único dentro de cada recorrido. Un mismo paradero puede aparecer más de una vez con ocurrencias distintas.

- El orden se toma de la posición persistida, nunca del orden alfabético o del ID del paradero.

- El recorrido inexistente o inactivo produce 404. Se distingue un recorrido vacío y se rechaza persistir una coordenada fuera de rango. Desde el detalle, tocar un paradero abre su ubicación en el mapa.

### Resultado y persistencia

Secuencia de paraderos visible con IDs que permiten validar un destino en RF09.

### Criterios de aceptación

CA06.1  R01 devuelve P01, P02 y P03 en posiciones 1, 2 y 3, aun si sus nombres no están en orden alfabético.

CA06.2  R02 muestra su propia secuencia y no reutiliza la de R01.

CA06.3  Cada registro incluye código, nombre, posición y coordenadas válidas; la selección retiene el ID de ocurrencia.

CA06.4  Recorrido desconocido, lista vacía y falla de red producen mensajes distintos y no una selección de destino inválida.

### Evidencia para la evaluación

integration.test.js: orden, ocurrencias, coordenadas y recorrido inexistente; lines.spec.ts: salto a Mapa.

## RF07 Visualizar vehículos en circulación

Estado de implementación · Implementado

Mapa · Visitante o usuario autenticado

### Precondiciones y flujo principal

Al abrir Mapa se consultan los vehículos de servicios activos. La pantalla ubica cada vehículo que tiene coordenadas y ofrece una lista accesible.

### Validaciones y alternativas

- Se excluyen vehículos inactivos y servicios finalizados. Se marca como desactualizada una muestra que supera 30 segundos y se distingue la ausencia de posición. El origen simulado se identifica.

### Resultado y persistencia

La consulta pública devuelve la última muestra disponible y su origen sin datos personales. Las muestras de servicio se almacenan en posicion_vehiculo.

### Criterios de aceptación

CA07.1  Verificar muestras frescas, antiguas y ausentes. Comprobar que un vehículo excluido no aparece y que la interfaz identifica la simulación.

### Evidencia para la evaluación

rf07.test.js: «RF07 devuelve la última muestra fresca y el contrato público sin datos personales» y map.spec.ts: «map renders canvas and an accessible vehicle list».

## RF08 Vincular pasajero a un vehículo por código

Prioridad alta · Implementado

Módulo: Viaje y solicitudes. Actor: Pasajero autenticado. Dependencias: RF02 y servicio activo con recorrido de RF06.

El sistema deberá vincular al pasajero con el servicio activo de un vehículo mediante el ingreso manual de un código único.

### Precondiciones y flujo principal

El pasajero tiene sesión válida. El vehículo está activo y tiene exactamente un servicio activo con conductor y recorrido. Para esta entrega puede prepararse mediante datos de prueba.

El pasajero introduce el código. La API lo valida, resuelve el vehículo y su servicio activo y crea el vínculo. La aplicación muestra vehículo, línea y sentido para confirmar el contexto del viaje.

### Validaciones y alternativas

- Código de 4 a 12 caracteres alfanuméricos, normalizado a mayúsculas. Código inexistente, vehículo inactivo o sin servicio activo no crean vínculo.

- Solo se permite un vínculo activo por pasajero. Repetir el mismo código conserva el vínculo existente sin duplicarlo.

- Intentar otro vehículo con un vínculo activo devuelve conflicto y conserva el original. El vínculo se realiza mediante código manual.

### Resultado y persistencia

Vínculo persistido entre pasajero y servicio activo; el código por sí solo nunca concede acceso como conductor.

### Criterios de aceptación

CA08.1  El código BUS001 vincula al servicio S01 y muestra su vehículo, línea y sentido; el vínculo sobrevive al reinicio del backend.

CA08.2  Código inválido, desconocido, vehículo inactivo o sin servicio generan rechazo sin crear filas de vínculo.

CA08.3  Repetir BUS001 no duplica el vínculo. BUS002 con S01 aún vinculado devuelve conflicto y no cambia el servicio.

CA08.4  Sin token se recibe 401; un conductor o administrador recibe 403 en la operación de pasajero.

### Evidencia para la evaluación

integration.test.js: «RF08 crea vínculo persistente, idempotente y no permite cambiarlo»; voybus.spec.ts: vínculo y código inválido.

## RF09 Solicitar parada en el recorrido vinculado

Prioridad alta · Implementado

Módulo: Viaje y solicitudes. Actor: Pasajero autenticado. Dependencias: RF08 y RF06.

El sistema deberá registrar una solicitud digital de parada para una ocurrencia futura del recorrido del servicio al que está vinculado el pasajero.

### Precondiciones y flujo principal

Vínculo y servicio activos. El servicio registra la última posición de paradero pasada; para la demostración se prepara de forma reproducible. La solicitud se realiza estando a bordo según declaración del pasajero.

El pasajero selecciona un destino de la secuencia y confirma. El backend valida identidad, vínculo, servicio y posición. Una transacción registra la solicitud pendiente y su clave de idempotencia. Solo entonces la aplicación muestra ID, destino y estado.

### Validaciones y alternativas

- El destino debe pertenecer al recorrido del servicio y tener posición mayor que la última pasada. Paradero actual/pasado o de otro recorrido se rechaza.

- Solo puede existir una solicitud pendiente o reconocida por vínculo. Una segunda solicitud diferente devuelve conflicto.

- Un reintento con la misma clave y los mismos datos devuelve la solicitud original. La misma clave con otro destino devuelve conflicto. El cliente no muestra éxito antes de confirmar el servidor.

### Resultado y persistencia

Una sola solicitud pendiente con pasajero, vínculo, servicio, destino y fecha del servidor; visible para RF10 y RF14.

### Criterios de aceptación

CA09.1  Con S01 en posición 1, solicitar la ocurrencia 3 crea un ID persistente en estado pendiente.

CA09.2  Destino de otro recorrido, posición 1, vínculo cerrado o servicio finalizado se rechazan sin insertar solicitud.

CA09.3  Doble toque y reenvío con igual clave dejan una sola fila. Otra clave con una solicitud activa devuelve conflicto.

CA09.4  Tras perder la respuesta, reintentar con la misma clave recupera el ID original. Sin conexión se informa envío no confirmado.

### Evidencia para la evaluación

integration.test.js: destino pasado o ajeno, doble toque y respuesta perdida; voybus.spec.ts: reintento.

## RF10 Consultar estado de una solicitud propia

Prioridad alta · Implementado

Módulo: Viaje y solicitudes. Actor: Pasajero autenticado. Dependencias: RF09.

El sistema deberá permitir que el pasajero consulte una solicitud de su propiedad y vea su estado persistido, destino y fecha de última actualización.

### Precondiciones y flujo principal

Existe una solicitud del pasajero. La consulta usa su ID y autentica al propietario en cada acceso.

El pasajero abre el comprobante o recarga el detalle. El backend verifica propiedad y devuelve el estado actual. La vista consulta cada cinco segundos mientras está visible y conectada y ofrece actualización manual.

### Validaciones y alternativas

- Los estados son pendiente, reconocida, atendida, cancelada y expirada. Las transiciones están definidas en las reglas de negocio.

- El seguimiento se puede consultar después de cerrar el vínculo. Una solicitud de otro pasajero o un ID inexistente devuelve 404 sin exponer datos.

- Una falla de conexión conserva el último dato con aviso de desactualización. No cambiar a reconocida o atendida sin respuesta persistida del servidor.

### Resultado y persistencia

Estado legible del registro existente. Consultar nunca modifica la solicitud.

### Criterios de aceptación

CA10.1  Tras RF09 se muestra el mismo ID, destino y estado pendiente, incluso luego de reabrir la aplicación e iniciar sesión.

CA10.2  Un estado persistido en datos de prueba se refleja con su fecha en la siguiente actualización. Las transiciones operativas siguen RF11, RF13 y RF15.

CA10.3  Una cuenta distinta y un ID inexistente reciben 404; un token inválido recibe 401.

CA10.4  Sin red, se avisa que el dato no está actualizado; al reconectar se recupera el estado y no se crean solicitudes.

### Evidencia para la evaluación

integration.test.js: propietario y estados persistidos; voybus.spec.ts: comprobante y recuperación.

## RF14 Consultar solicitudes del servicio como conductor

Prioridad alta · Implementado

Módulo: Operación del conductor. Actor: Conductor autenticado. Dependencias: RF02 y RF09; asignación del servicio preparada.

El sistema deberá mostrar al conductor las solicitudes activas del servicio que tiene asignado, con destino y cantidad de solicitudes por paradero.

### Precondiciones y flujo principal

El conductor está asignado a un único servicio activo. Para esta entrega la asignación se obtiene de datos de prueba; iniciarla desde una pantalla pertenece a RF13.

El conductor abre la bandeja. El backend determina su servicio por la identidad autenticada y devuelve solicitudes pendientes y reconocidas. La aplicación muestra IDs, estado, destino, hora y conteo por ocurrencia de paradero.

### Validaciones y alternativas

- La autorización debe comprobar la asignación real en el servidor. Cambiar el ID de servicio en una URL no permite ver otro vehículo.

- Se ordena por posición del destino y luego por fecha de creación. Cada solicitud cuenta una vez. No se muestran correo, contraseña ni otros datos personales del pasajero.

- La vista consulta cada cinco segundos mientras está visible y conectada. Sin servicio activo muestra un estado explicativo. La lectura no cambia el estado.

### Resultado y persistencia

Bandeja actualizada del servicio autorizado. El conteo representa solicitudes, sin afirmar que mide todos los pasajeros del vehículo.

### Criterios de aceptación

CA14.1  La solicitud creada en RF09 aparece con el mismo ID y destino en la bandeja del conductor de S01.

CA14.2  Dos solicitudes activas hacia la misma ocurrencia producen conteo 2; atendidas, canceladas y expiradas no se incluyen.

CA14.3  El conductor de S02 no puede leer S01; un pasajero recibe 403 y no se exponen datos personales.

CA14.4  Sin servicio hay estado vacío. Sin red hay aviso y reintento; al reconectar se actualiza sin duplicar ni reconocer solicitudes.

### Evidencia para la evaluación

integration.test.js: «RF14 muestra mismo ID, agrupa por destino y omite datos personales»; voybus.spec.ts: bandeja.

## RF19 Ingresar con Google

Estado de implementación · Implementado

Identidad y acceso · Usuario · Proveedor habilitado

### Precondiciones y flujo principal

El usuario elige Continuar con Google. La API verifica el ID token y su audiencia. Si ya existe el sub, abre esa cuenta. Para correo verificado coincidente y habilitado para vinculación automática, vincula la cuenta existente; con correo nuevo crea un pasajero.

### Validaciones y alternativas

- Correo verificado y sub obligatorio. Credencial inválida devuelve 401, proveedor sin configurar 503 y vínculo incompatible 409. Una cuenta inactiva no accede. En móvil se usa una compilación de desarrollo compatible según LOGIN.md.

### Resultado y persistencia

Al vincular automáticamente, se conserva el ID, se persiste google_sub, se anula password_hash y se incrementa sesion_version. Se emite la sesión correspondiente al rol.

### Criterios de aceptación

CA19.1  Ingresar dos veces con el mismo sub mantiene una cuenta. Vincular un correo existente invalida su contraseña y sus sesiones previas. Rechazar una credencial inválida o un sub incompatible. Falta prueba con credenciales reales y dispositivo.

### Evidencia para la evaluación

auth-providers.test.js: «Google vincula el correo, invalida clave y sesión, y rechaza otro sub» y «publica proveedores disponibles y crea un pasajero de Google una sola vez».

## RF20 Ingresar por teléfono

Estado de implementación · Implementado

Identidad y acceso · Usuario · Proveedor habilitado

### Precondiciones y flujo principal

Se ingresa un teléfono, se pide un código SMS y se verifica. Si el número ya tiene cuenta activa se inicia sesión. Si es nuevo, una autorización de registro de 10 minutos permite completar el alta indicando el nombre.

### Validaciones y alternativas

- Se normaliza a E.164 y se admite el móvil chileno de nueve dígitos. Código de seis dígitos, de un uso, con vigencia de 10 minutos y hasta cinco fallos. Reenvío mínimo de 30 s, máximo cinco por número y veinte por IP por hora. Twilio Verify por REST con credenciales; en desarrollo puede usarse un código en consola. Sin Twilio en producción se responde 503 al pedir el envío.

### Resultado y persistencia

Se conserva un único usuario por número. El nuevo pasajero tiene teléfono y puede carecer de correo y contraseña.

### Criterios de aceptación

CA20.1  Verificar alta, ingreso posterior, expiración, rechazo del segundo uso y aplicación de los límites. Probar la rama Twilio con respuesta simulada y dejar pendiente el envío real en dispositivo.

### Evidencia para la evaluación

auth-providers.test.js: «SMS dev normaliza, verifica una vez, registra y vuelve a la misma cuenta» y «Twilio Verify inicia y verifica por REST sin imprimir el código»; auth.spec.ts: envío dev.

## RF21 Garantizar correo único

Estado de implementación · Implementado

Identidad y acceso · Usuario · RF01 o RF19

### Precondiciones y flujo principal

Antes de buscar o registrar un correo, el servidor recorta espacios externos y convierte a minúsculas. SQLite aplica la unicidad con UNIQUE COLLATE NOCASE.

### Validaciones y alternativas

- El alta con un correo existente devuelve 409. El caso del correo verificado de Google sigue RF19; las cuentas sin correo pueden guardar NULL.

### Resultado y persistencia

Se persiste un único titular por correo. El alta por teléfono puede quedar sin correo.

### Criterios de aceptación

CA21.1  Enviar altas concurrentes con el mismo correo en distintas mayúsculas y comprobar que se crea una fila. Verificar que un alta por correo no duplica una cuenta de Google.

### Evidencia para la evaluación

integration.test.js: «RF01 correo repetido y altas concurrentes dejan una sola cuenta» y auth-providers.test.js: vínculo por correo.

## RF22 Mantener sesiones por rol

Estado de implementación · Implementado

Identidad y acceso · Usuario activo · RF02, RF19 o RF20

### Precondiciones y flujo principal

La API emite una sesión de 30 días para pasajero y conductor, y de 60 minutos para administrador. El cliente conserva la sesión mediante cookie HttpOnly en web o SecureStore en móvil.

### Validaciones y alternativas

- Una petición autenticada renueva cuando quedan menos de 15 días o, para el administrador, menos de 55 minutos. La caducidad del administrador se mide desde la emisión o última renovación. Al vencer, HTTP 401 cierra la sesión en la app.

### Resultado y persistencia

Se conserva la versión de sesión. La API devuelve X-Session-Token, expuesto por CORS, y renueva la cookie cuando se usa ese canal.

### Criterios de aceptación

CA22.1  Reabrir con una sesión válida. Verificar duración, umbrales, recepción de la renovación y rechazo de un token administrativo vencido.

### Evidencia para la evaluación

auth-providers.test.js: «renueva según el rol y expone X-Session-Token a CORS»; integration.test.js: rechazo de tokens vencidos; voybus.spec.ts: reapertura.

## RF23 Actualizar el mapa con GPS simulado

Estado de implementación · Implementado

Mapa · Visitante o usuario · RF07 y RF24

### Precondiciones y flujo principal

Mapa actualiza posiciones sobre los trazados, mantiene el encuadre del usuario y permite seleccionar micros o paraderos. El simulador de tráfico GTFS calcula cuatro micros por línea habilitada; el simulador de servicios RF07 genera muestras periódicas cuando SIMULAR_GPS está habilitado.

### Validaciones y alternativas

- Sin autorización de red o sin datos se muestra un aviso o estado recuperable. Las micros se ocultan bajo zoom 12,5, se muestran como puntos hasta 14 y como íconos desde 14. El filtro mantiene las micros seleccionables. Tocar un área vacía deselecciona.

### Resultado y persistencia

Las posiciones virtuales del mapa GTFS se calculan para consulta. El simulador de servicios persiste sus muestras con origen simulacion. Las llegadas se presentan como estimaciones.

### Criterios de aceptación

CA23.1  Verificar que las posiciones cambian, respetan suspensiones y muestran su origen. Comprobar las franjas de zoom, la selección y que el refresco no reinicia la cámara.

### Evidencia para la evaluación

mapTraffic.test.js: «mapa GTFS expone coordenadas GeoJSON e IDs reales y simula 4 buses por línea»; rf07.test.js: escritura cada cinco segundos; map.spec.ts: franjas de zoom.

## RF24 Dibujar trazados GTFS

Estado de implementación · Implementado

Red y mapa · Visitante o usuario · Catálogo GTFS cargado

### Precondiciones y flujo principal

La geometría del viaje representativo se obtiene por recorrido y sentido. Al seleccionar una micro se destaca su trazado con el color de la línea base.

### Validaciones y alternativas

- Se conserva la secuencia de los paraderos. La ficha de la red atribuye GTFS Antofagasta 2025, con vigencia finalizada el 31-12-2025. El aviso de desvío temporal de la 129 acompaña el trazado publicado.

### Resultado y persistencia

La extracción versiona las formas en el conjunto de datos GTFS. Consultar la geometría no cambia el catálogo.

### Criterios de aceptación

CA24.1  Abrir una variante o micro y comprobar sentido, color y forma correctos. Verificar desviación máxima de 5 m del original y paraderos a 40 m o menos de su trazado.

### Evidencia para la evaluación

gtfs.test.js: «trazado GTFS conserva esquinas y queda a 5 m o menos del original»; mapLayers.spec.ts: «traza rutas con geometría y colores GTFS».

## RF25 Filtrar micros por línea

Estado de implementación · Implementado

Mapa · Visitante o usuario · RF23

### Precondiciones y flujo principal

En el panel del Mapa se elige una línea. El acceso Ver micros desde Líneas abre el mapa con ese contexto. Al elegir un paradero se consideran los servicios que aún pasarán por él.

### Validaciones y alternativas

- En el contexto de un paradero se ofrecen solo líneas que lo sirven. Si se selecciona una micro, se muestra su recorrido y se oculta la flota restante. Al limpiar se recupera la lista correspondiente.

### Resultado y persistencia

El filtro es estado de la vista y no altera el catálogo. Mapa y lista muestran la misma selección.

### Criterios de aceptación

CA25.1  Elegir y quitar una línea, probar a zoom bajo y comprobar que solo se ven las micros correspondientes. En un paradero excluir servicios que ya pasaron.

### Evidencia para la evaluación

map.spec.ts: «buses appear by zoom band with fade and stay visible when a line filter pins them» y «map filters by future service ID and draws only the selected vehicle route».

## RF26 Centrar en mi ubicación

Estado de implementación · Implementado

Mapa · Visitante o usuario · Permiso y geo­localización disponibles

### Precondiciones y flujo principal

El usuario toca Mi ubicación. El dispositivo o navegador solicita permiso y, al obtener posición, centra el mapa y muestra un marcador propio.

### Validaciones y alternativas

- Informa permiso denegado, ubicación no disponible, origen web inseguro o posición fuera de Antofagasta. Se ofrece abrir ajustes cuando corresponda. Las consultas de micros no desplazan la cámara.

### Resultado y persistencia

La coordenada queda en la vista del dispositivo y no se escribe en la API.

### Criterios de aceptación

CA26.1  Probar permiso aceptado y denegado, GPS apagado, centrado y posición fuera de la ciudad en teléfono y web.

### Evidencia para la evaluación

Implementado · ubicacion.spec.ts recorre permiso aceptado, permiso denegado, GPS apagado y posición fuera de Antofagasta en móvil y escritorio web, con geolocalización simulada. En teléfono usa useUserLocation.ts con expo-location; la prueba en iPhone sigue en P01.

## RF27 Gestionar favoritos

Estado de implementación · Implementado

Favoritos · Visitante o pasajero

### Precondiciones y flujo principal

Desde Líneas se guarda una línea o recorrido y desde Favoritos se consulta o quita. Sin sesión, se guarda en el dispositivo y se muestra un aviso la primera vez; al ingresar se sincroniza con la cuenta de pasajero.

### Validaciones y alternativas

- La API exige rol pasajero, valida la relación de recorrido y línea y rechaza el acceso a favoritos ajenos. Repetir un alta conserva el mismo registro.

### Resultado y persistencia

Los favoritos de cuenta quedan en SQLite; los del visitante permanecen en el dispositivo hasta sincronizar.

### Criterios de aceptación

CA27.1  Guardar sin cuenta, comprobar el aviso único, ingresar y verificar la copia sin duplicados. Quitar un favorito propio y rechazar uno ajeno.

### Evidencia para la evaluación

favorites.spec.ts: «device favorites remind once and sync to the passenger account» y v2.test.js: favoritos propios e idempotentes.

## RF28 Navegar el perfil por subpantallas

Estado de implementación · Implementado

Perfil · Usuario autenticado

### Precondiciones y flujo principal

El usuario abre Perfil desde la cabecera y entra a edición, historial, preferencias, privacidad o seguridad. Desde cada pantalla puede regresar al menú; los pasajeros también acceden a Favoritos.

### Validaciones y alternativas

- Nombre de 2 a 80 caracteres. Foto privada JPEG o PNG hasta 512 KB y avatar genérico cuando falta. Historial solo del pasajero. Cambiar contraseña conserva la sesión actual y revoca las demás.

### Resultado y persistencia

Se persisten nombre, foto y preferencias de cuenta. El historial presenta viajes cerrados y solicitudes propias; el cierre ordinario sigue RF03.

### Criterios de aceptación

CA28.1  Abrir cada subpantalla, volver al menú, editar nombre, agregar y quitar foto y comprobar que el historial omite datos ajenos y que cambiar la clave revoca otra sesión.

### Evidencia para la evaluación

profile.spec.ts: «each profile option opens a separate screen and Back returns to the menu» y pruebas de foto y contraseña; v2.test.js: historial propio.

## RF29 Gestionar cuenta y acceso

Estado de implementación · Implementado

Perfil · Usuario autenticado

### Precondiciones y flujo principal

Desde Cuenta y acceso se vincula o quita Google, se verifica el teléfono antes de agregarlo o cambiarlo, se verifica el nuevo correo y se pueden cerrar las demás sesiones sin cambiar contraseña.

### Validaciones y alternativas

- Impedir quitar el último método o usar un identificador ajeno. Verificar códigos y aplicar límites. El correo usa Resend por REST, modo dev fuera de producción o 503 en producción sin configuración. Vincular Google desde la cuenta conserva el correo registrado.

### Resultado y persistencia

Se persisten métodos verificados. El cierre de otras sesiones incrementa sesion_version y renueva el dispositivo que lo solicitó.

### Criterios de aceptación

CA29.1  Vincular y quitar métodos, rechazar duplicados y el último método, verificar cambio de correo y comprobar que otro dispositivo pierde acceso.

### Evidencia para la evaluación

ProfileAccount.tsx y perfil.test.js: vincular Google, verificar teléfono y correo, proteger último método y revocar sesiones. profile.spec.ts abre Cuenta y acceso.

## RF30 Configurar mapa y accesibilidad

Estado de implementación · Implementado

Ajustes · Visitante o usuario autenticado

### Precondiciones y flujo principal

Abrir Mapa y accesibilidad desde Perfil o Ajustes. Elegir tamaño de texto, movimiento, contraste alto, resaltado de favoritos y visualización de solo micros eléctricas.

### Validaciones y alternativas

- Tamaños 100 %, 115 % o 130 %. Movimiento según sistema, activado o desactivado. Contraste alto, resaltado y filtro eléctrico son opciones independientes. Disponible sin cuenta.

### Resultado y persistencia

Guardar las opciones por dispositivo y aplicar sus cambios en interfaz y mapa.

### Criterios de aceptación

CA30.1  Cambiar cada opción, reabrir sin sesión y comprobar que el texto, el movimiento y el mapa conservan la configuración.

### Evidencia para la evaluación

AccessibilitySettings.tsx y preferences.tsx; profile.spec.ts: visitante abre Mapa y accesibilidad y cambia el tamaño del texto.

## RF31 Gestionar privacidad y datos

Estado de implementación · Implementado

Perfil · Usuario autenticado; borrado de historial y de cuenta solo para pasajeros

### Precondiciones y flujo principal

Privacidad y datos permite exportar información propia. El pasajero puede borrar el historial cerrado o eliminar su cuenta mediante confirmación explícita.

### Validaciones y alternativas

- Para eliminar se exige ELIMINAR y la contraseña correcta si existe clave. Rechazar por 403 otros roles y por 409 si hay viaje o solicitud activos. La exportación excluye hashes y secretos.

### Resultado y persistencia

Exportar voybus-mis-datos.json con usuario, métodos, preferencias, favoritos e historial. Eliminar la cuenta y sus datos asociados en una transacción. Al borrar historial se conservan vínculos y solicitudes activos.

### Criterios de aceptación

CA31.1  Descargar y verificar solo datos propios. Confirmar que un viaje activo impide eliminar la cuenta y que borrar historial conserva activos. Al completar el borrado la sesión deja de autorizar.

### Evidencia para la evaluación

Privacidad y datos (ProfileAccount.tsx); perfil.test.js: exportación propia, borrado de historial cerrado y eliminación condicionada de cuenta.

## RF32 Consultar ayuda y enviar reportes

Estado de implementación · Implementado

Ayuda y acerca de · Visitante o usuario; revisión por administrador

### Precondiciones y flujo principal

Ayuda y acerca de presenta preguntas frecuentes, términos, versión y atribución GTFS. El visitante o usuario elige el tipo de reporte y envía un mensaje. El administrador puede listar y marcar reportes como revisados.

### Validaciones y alternativas

- Tipos error, sugerencia u otro; mensaje de 10 a 1000 caracteres y hasta cinco envíos por hora por IP o usuario. Se admite reporte sin sesión. Solo el administrador cambia el estado.

### Resultado y persistencia

Guardar reporte con tipo, mensaje, fecha, plataforma y versión cuando estén disponibles; usuario opcional. Estado inicial nuevo, con revisión posterior.

### Criterios de aceptación

CA32.1  Enviar con y sin sesión, rechazar mensaje inválido o exceso de envíos y confirmar que solo un administrador puede marcarlo revisado.

### Evidencia para la evaluación

profile.spec.ts: Ayuda envía reporte con API simulada; perfil.test.js: envíos reales de prueba, cuota y revisión administrativa.

## RF33 Elegir tema claro u oscuro

Estado de implementación · Implementado

Apariencia · Visitante o usuario

### Precondiciones y flujo principal

Cambiar entre Claro, Oscuro y Sistema desde Perfil o Ajustes. El cliente aplica Costa en claro y Pulso en oscuro.

### Validaciones y alternativas

- Sistema sigue la preferencia del dispositivo. La selección debe aplicar al mapa y conservar la legibilidad de los errores y controles.

### Resultado y persistencia

La elección se guarda en el dispositivo y se restaura al reabrir.

### Criterios de aceptación

CA33.1  Cambiar y reabrir con cada tema; comprobar modo sistema y contraste de texto y controles en ambos temas.

### Evidencia para la evaluación

profile.spec.ts: «profile edits name and persists language/theme; wrong password keeps session» y prueba de visitante; a11y.spec.ts: contraste.

## RF34 Elegir español o inglés

Estado de implementación · Implementado

Preferencias · Visitante o usuario

### Precondiciones y flujo principal

El usuario elige Español o English desde Ajustes o Perfil. Las pantallas actualizan sus textos mediante los diccionarios de la aplicación.

### Validaciones y alternativas

- La API solo acepta es y en. La opción está disponible sin sesión. La actualización parcial conserva el resto de preferencias.

### Resultado y persistencia

Idioma persistido en el dispositivo y, para el usuario autenticado, también en usuario.idioma.

### Criterios de aceptación

CA34.1  Cambiar a inglés, reabrir, comprobar la elección y volver a español. Rechazar un código sin soporte en la API.

### Evidencia para la evaluación

profile.spec.ts: persistencia de idioma y tema; v2.test.js: «v2 preferencias valida idioma y tipos booleanos y conserva opciones no editadas».

## RF35 Usar controles accesibles

Estado de implementación · Parcial

Interfaz · Visitante o usuario

### Precondiciones y flujo principal

Recorrer navegación y formularios mediante controles con etiquetas, roles y estados. En web se puede navegar con teclado y foco visible, y si el sistema pide movimiento reducido, se conservan fundidos o cambios inmediatos.

### Validaciones y alternativas

- El estado combina texto e iconos, los controles principales tienen objetivos de al menos 48 unidades y se distinguen los estados de error, carga y selección.

### Resultado y persistencia

La adaptación al movimiento del sistema funciona sin cuenta. El ajuste manual corresponde a RF30. El sistema de movimiento usa transform y opacity. Con movimiento reducido quedan los fundidos o el estado estático, según docs/designs/premium-motion.md.

### Criterios de aceptación

CA35.1  Recorrer teclado y controles, comprobar contraste, roles y foco, probar texto escalado y completar los mismos recorridos con VoiceOver y TalkBack.

### Evidencia para la evaluación

a11y.spec.ts: objetivos táctiles, foco y movimiento reducido; trip.spec.ts: semántica de pasos. Falta validación nativa de RNF05.

## RF36 Administrar el estado de líneas

Estado de implementación · Implementado

Administración · Administrador autenticado

### Precondiciones y flujo principal

Desde Estado de líneas el administrador confirma un estado manual o vuelve a automático. En automático, la línea está activa si hay al menos una micro con posición visible; de lo contrario queda inactiva.

### Validaciones y alternativas

- Modo manual admite activa, inactiva y temporal. La API exige rol administrador. La indicación corresponde al estado en VoyBus y se refleja en el catálogo.

### Resultado y persistencia

Se persiste el modo y el estado manual en linea y se audita en linea_estado_evento el cambio con actor y fecha.

### Criterios de aceptación

CA36.1  Fijar estado, verlo reflejado, volver a automático y comprobar auditoría. Rechazar la misma operación con un pasajero.

### Evidencia para la evaluación

admin.spec.ts: «administrator confirms status changes and sees the audit actor»; v2.test.js: modos, auditoría y permisos.

## RF37 Configurar avisos locales

Estado de implementación · Parcial

Preferencias · Usuario autenticado

### Precondiciones y flujo principal

Activar avisos de cambios en líneas favoritas o en solicitudes propias. La aplicación detecta cambios al consultar el servidor. En web, presenta avisos dentro de la app.

### Validaciones y alternativas

- Se solicita permiso del sistema para avisos nativos. Los avisos dependen de las consultas y de los permisos; el push remoto queda fuera del alcance.

### Resultado y persistencia

Se guarda un valor por usuario y tipo en preferencia_notificacion.

### Criterios de aceptación

CA37.1  Cambiar ambos tipos de aviso por separado, reabrir y verificar su efecto con cambios de estado y permisos aceptados o denegados.

### Evidencia para la evaluación

v2.test.js: «v2 preferencias valida idioma y tipos booleanos y conserva opciones no editadas»; Preferencias en Perfil. Prueba nativa de entrega sin localizar.

## RF38 Subirse a la micro por cercanía

Estado de implementación · Implementado

Viaje · Pasajero autenticado · Ubicación disponible

### Precondiciones y flujo principal

En el paso Vincular de Mi viaje, el pasajero toca Estoy arriba de la micro y autoriza la ubicación. La aplicación muestra las micros elegibles en orden de distancia, con vehículo, línea y distancia. El pasajero selecciona una y confirma la micro y la línea.

### Validaciones y alternativas

- La API comprueba coordenadas, precisión de hasta 50 m, servicio activo, muestra de hasta 30 s de antigüedad y distancia de hasta 40 m. Revalida al vincular y limita a 10 intentos por pasajero en 10 minutos. La cercanía usa la ubicación declarada por el dispositivo. Si faltan permisos o micros elegibles, se conserva la opción de código.

### Resultado y persistencia

Se crea o devuelve el vínculo del servicio elegido según RN03 y RN17, y Mi viaje pasa a Destino.

### Criterios de aceptación

CA38.1  Listar primero la micro elegible más cercana, confirmar y comprobar un único vínculo. Rechazar ubicación imprecisa, muestra vencida, micro lejana y vínculo a otro servicio si ya hay un viaje activo.

### Evidencia para la evaluación

Mi viaje, Trip.tsx; viaje-conductor.test.js: posiciones frescas a 30 m, rechazo por distancia, antigüedad y precisión, y límite de intentos.

## RF39 Avisar que espero en el paradero

Estado de implementación · Implementado

Mapa y bandeja · Pasajero para avisar y conductor en servicio para consultar

### Precondiciones y flujo principal

El pasajero autenticado abre un paradero en el mapa, toca Avisar que estoy aquí, concede ubicación y confirma paradero y línea. Si hay filtro de línea se usa esa línea. La aplicación muestra el aviso activo y permite cancelarlo.

### Validaciones y alternativas

- La API exige coordenadas válidas, precisión de hasta 50 m y distancia de hasta 60 m al paradero. Rechaza si el pasajero tiene un viaje activo. Mantiene un aviso activo por pasajero, con repetición idempotente para el mismo paradero y línea.

### Resultado y persistencia

El aviso se guarda en aviso_espera y vence a los 20 minutos. Aparece en la bandeja si el paradero sigue en el recorrido y coincide la línea o se omitió. Pasa a atendido al superar el paradero aplicable, a cancelado por el pasajero o a expirado al vencer o al cerrar un servicio aplicable.

### Criterios de aceptación

CA39.1  Crear a 50 m y rechazar fuera del radio. Repetir y comprobar que solo hay un aviso. Verificar filtrado por línea y recorrido, consulta del titular, cancelación, atención y vencimiento.

### Evidencia para la evaluación

Mapa y Bandeja; viaje-conductor.test.js: aviso a 50 m, unicidad, consulta, filtrado, atención, vencimiento y cancelación.

## RF40 Asignar y consultar turnos

Estado de implementación · Implementado

Conductor, turnos y vehículos (VEH) · Administrador para asignar; conductor para consultar e iniciar

### Precondiciones y flujo principal

En Turnos, el administrador elige un conductor activo, un vehículo activo que no esté fuera de servicio y un recorrido activo, y fija inicio y fin. Al confirmar, el turno queda programado. El conductor ve sus turnos no cancelados desde el día anterior hasta siete días después. Puede iniciar el servicio desde un turno propio entre 30 minutos antes del inicio y el fin. El servicio toma el vehículo y el recorrido del turno, y el turno pasa a en curso. Al cerrar el servicio, el turno pasa a completado.

### Validaciones y alternativas

- El fin debe ser posterior al inicio y la duración no puede superar 12 horas. Un solape con otro turno no cancelado del mismo conductor o vehículo devuelve 409 TURNO_SOLAPADO.

- Solo un turno programado se edita o cancela; en otro estado se devuelve 409 TURNO_NO_EDITABLE. Iniciar fuera de la ventana devuelve 409 TURNO_FUERA_DE_HORARIO. Un turno ajeno no se puede iniciar.

- Un vehículo fuera de servicio no recibe turnos ni inicia servicio y se devuelve 409 VEHICULO_FUERA_DE_SERVICIO. Iniciar con vehículo y recorrido, sin turno, sigue disponible.

### Resultado y persistencia

Se guarda una fila en turno con creado_por y creado_en. El servicio iniciado guarda servicio.turno_id y el estado del turno sigue al servicio.

### Criterios de aceptación

CA40.1  Crear un turno válido y verlo en la lista del administrador y en la del conductor asignado.

CA40.2  Rechazar solape por conductor o por vehículo, fin anterior al inicio, duración mayor a 12 h y vehículo fuera de servicio.

CA40.3  Iniciar desde el turno dentro de la ventana y comprobar en curso, servicio.turno_id y completado al cerrar. Rechazar un inicio fuera de la ventana y un turno ajeno.

CA40.4  Editar o cancelar un turno programado y rechazar la misma operación sobre uno en curso o completado.

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. Pantalla Turnos del administrador y lista de turnos en la bandeja del conductor.

## RF41 Registrar estado del vehículo e incidencias

Estado de implementación · Implementado

Conductor, turnos y vehículos (VEH) · Conductor con servicio activo para informar; administrador para resolver

### Precondiciones y flujo principal

Desde la bandeja, el conductor elige el estado del vehículo de su servicio: operativo, con falla o fuera de servicio. Si no es operativo, indica tipo, gravedad y una descripción opcional, y confirma. Se crea una incidencia abierta. El conductor consulta sus incidencias de los últimos siete días. El administrador lista las incidencias abiertas o resueltas y marca cada una como resuelta.

### Validaciones y alternativas

- Solo el conductor con servicio activo sobre ese vehículo cambia su estado. Si el estado no es operativo, se exigen el tipo (falla mecánica, accidente, congestión, desvío, aseo u otro) y la gravedad (baja, media o alta). La descripción admite hasta 500 caracteres.

- Volver a operativo no cierra incidencias. Resolver una incidencia ya resuelta conserva el resultado. Cuando el administrador resuelve todas las incidencias abiertas de un vehículo, este vuelve a operativo.

### Resultado y persistencia

Se actualiza vehiculo.estado_operativo. La incidencia guarda vehículo, conductor, servicio, tipo, gravedad, descripción, creada_en y, al resolverse, resuelta_en y resuelta_por.

### Criterios de aceptación

CA41.1  Informar con falla y comprobar la incidencia abierta y el nuevo estado en Vehículos y Monitoreo.

CA41.2  Rechazar el cambio sin tipo o gravedad, por un conductor sin servicio sobre el vehículo y por un pasajero.

CA41.3  Resolver dos veces deja la misma incidencia resuelta. Al resolver la última abierta, el vehículo vuelve a operativo.

CA41.4  Con el vehículo fuera de servicio, rechazar un turno nuevo y el inicio de un servicio (RF40).

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. Bandeja del conductor y pantallas Vehículos y Monitoreo del administrador.

## RF42 Enviar la ubicación GPS del conductor

Estado de implementación · Implementado

Conductor, turnos y vehículos (VEH) · Conductor con servicio activo · Permiso de ubicación

### Precondiciones y flujo principal

Con el servicio activo, la aplicación del conductor pide permiso de ubicación y envía la posición del teléfono a la API. El mapa público, la cercanía de RF38 y el monitoreo usan esa muestra e identifican su origen GPS.

### Validaciones y alternativas

- Solo se acepta para el servicio activo propio, con latitud y longitud válidas. La precisión es opcional y, si supera 100 m, se devuelve 422 PRECISION_INSUFICIENTE. Se admite una muestra cada 2 segundos; el exceso devuelve 429 DEMASIADAS_POSICIONES.

- Sin permiso o sin señal, el servicio continúa y el mapa conserva las posiciones simuladas identificadas. Si el servicio recibió GPS real en los últimos 30 segundos, el simulador no escribe posiciones para él.

### Resultado y persistencia

Se guarda una fila en posicion_vehiculo con origen gps y la fecha del servidor. La respuesta es 204 sin cuerpo.

### Criterios de aceptación

CA42.1  Enviar una posición válida y verla en el mapa y en Monitoreo con origen GPS y marcada como fresca.

CA42.2  Rechazar la precisión mayor a 100 m, dos muestras en menos de 2 s, coordenadas fuera de rango y un conductor sin servicio activo.

CA42.3  Comprobar que el simulador no reemplaza una posición GPS de los últimos 30 s y que vuelve a escribir cuando deja de recibirla.

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. Falta un recorrido real con el teléfono del conductor.

## RF43 Vincular por código QR

Estado de implementación · Implementado

Viaje y solicitud de parada (VIA) · Pasajero autenticado; conductor con servicio activo; administrador

### Precondiciones y flujo principal

El conductor toca Mostrar QR en su servicio activo. El administrador ve el mismo QR en el detalle del vehículo. El QR codifica el texto voybus:vincular: seguido del código de vinculación. En el paso Vincular de Mi viaje, el pasajero toca Escanear QR, concede la cámara y apunta al código. La aplicación extrae el código y continúa con el flujo de RF08.

### Validaciones y alternativas

- Se acepta el texto con el prefijo o el código solo. Un QR con otro contenido se informa como código no válido. El vínculo aplica las mismas reglas de RF08 y RN03.

- Sin cámara o con el permiso denegado, el pasajero conserva el ingreso manual del código. En web se usa la cámara si existe.

### Resultado y persistencia

No agrega datos. Se crea o se recupera el vínculo según RF08 y Mi viaje pasa a Destino.

### Criterios de aceptación

CA43.1  Escanear el QR del conductor crea el mismo vínculo que el código manual. Repetir el escaneo devuelve el vínculo vigente.

CA43.2  Un QR con otro formato o con un código inexistente informa el error y no crea vínculo.

CA43.3  Con la cámara denegada o ausente sigue disponible el ingreso manual.

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. front/src/QrCode.tsx dibuja el código. Falta probar el escaneo con la cámara de un teléfono.

## RF44 Monitorear la operación

Estado de implementación · Implementado

Administración de red y operación (ADM) · Administrador autenticado

### Precondiciones y flujo principal

En Monitoreo, el administrador ve un resumen con servicios activos, vehículos por estado operativo, incidencias abiertas, solicitudes activas, turnos de hoy y turnos sin iniciar. También ve los servicios activos con conductor, vehículo, línea, recorrido, última posición, origen y frescura, última parada, pasajeros y solicitudes activas. La vista lista las incidencias abiertas, de la más reciente a la más antigua, y los turnos atrasados, es decir, programados con inicio de hace más de 15 minutos.

### Validaciones y alternativas

- Solo el administrador accede; otro rol recibe 403. La consulta no modifica datos (RN08). La respuesta incluye generado_en para identificar el momento de la lectura.

### Resultado y persistencia

Consulta de servicio, turno, incidencia, vinculo_viaje, solicitud_parada y posicion_vehiculo. No persiste datos nuevos.

### Criterios de aceptación

CA44.1  Con el seed, los conteos del resumen coinciden con la base.

CA44.2  Un turno programado con inicio de hace más de 15 minutos aparece como atrasado y sale de la lista al iniciarse.

CA44.3  Una incidencia creada por RF41 aparece y sale al resolverse. Una posición GPS de RF42 se muestra con su origen.

CA44.4  Un pasajero o un conductor recibe 403.

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. Pantalla Monitoreo del administrador.

## RF45 Publicar comunicados

Estado de implementación · Implementado

Notificaciones y avisos (NTF) · Administrador para publicar; pasajeros, visitantes y conductores para leer

### Precondiciones y flujo principal

El administrador crea un comunicado con título, mensaje, audiencia y, si corresponde, línea, inicio y fin. Puede editarlo y desactivarlo. Pasajeros y visitantes ven en la aplicación los comunicados vigentes para ellos, en general o de la línea consultada. El conductor los recibe en su bandeja.

### Validaciones y alternativas

- Título de 3 a 80 caracteres y mensaje de 10 a 500. Audiencia todos, pasajeros o conductores. La línea debe existir. Solo el administrador crea o edita.

- Un comunicado es visible si está activo, ya comenzó, no terminó y su audiencia coincide con el rol. El visitante cuenta como pasajero. No hay push remoto.

### Resultado y persistencia

Se guarda en comunicado con creado_por y creado_en. Desactivar cambia activo a 0 y conserva el registro.

### Criterios de aceptación

CA45.1  Publicar para pasajeros y verlo como pasajero y como visitante, pero no en la bandeja del conductor.

CA45.2  Publicar para conductores y verlo en la bandeja, pero no como pasajero.

CA45.3  Desactivar o vencer el comunicado lo retira de todas las vistas.

CA45.4  Rechazar título o mensaje fuera de límites y la publicación desde un rol distinto de administrador.

### Evidencia para la evaluación

backend/test/entrega3.test.js; e2e/entrega3.spec.ts; e2e/admin-operacion.spec.ts. Pantalla Comunicados del administrador y bandeja del conductor.

## 4 Operación del pasajero

Mi viaje permite cancelar una solicitud pendiente y cerrar el vínculo. También ofrece vinculación por cercanía y por QR. El aviso de espera se inicia desde el paradero en el mapa.

### RF11 Cancelar una solicitud pendiente

Estado de implementación · Implementado

Viaje y solicitudes · Pasajero autenticado

El titular selecciona Cancelar solicitud en Mi viaje y confirma el destino. La solicitud pasa a cancelada con evento y fecha, sale de la bandeja activa y el comprobante muestra Solicitud cancelada.

Validación y aceptación. Conservar el estado al repetir la cancelación. Rechazar por conflicto si la solicitud fue reconocida, atendida o expirada. La transición transaccional protege frente al reconocimiento simultáneo.

viaje-conductor.test.js: titularidad y transición pendiente → cancelada; trip.spec.ts: confirmación y comprobante en Mi viaje.

## 5 Operación del conductor

La bandeja RF14 integra el servicio, las solicitudes, los avisos de espera, los turnos, el estado del vehículo y los comunicados. El conductor inicia desde un turno o eligiendo vehículo y recorrido, avanza por los paraderos y confirma el cierre.

### RF12 Desvincularse de un servicio

Estado de implementación · Implementado

Viaje y solicitudes · Pasajero autenticado

El pasajero confirma Me bajé. El vínculo queda cerrado con fecha, Mi viaje vuelve al paso Vincular y el historial conserva los registros.

Validación y aceptación. Rechazar si el vínculo tiene una solicitud pendiente o reconocida e informar su estado. Repetir el cierre conserva el resultado.

viaje-conductor.test.js: cierre idempotente e historial; trip.spec.ts: Me bajé, bloqueo con solicitud activa y retorno a Vincular.

### RF13 Iniciar y cerrar un servicio

Estado de implementación · Implementado

Operación del conductor · Conductor autenticado

En la bandeja, el conductor selecciona un vehículo disponible y recorrido activo, confirma el inicio y avanza al siguiente paradero. Al confirmar el cierre se registra el fin, se cierran vínculos y expiran solicitudes activas y avisos aplicables en una transacción.

Validación y aceptación. Aplicar RN02. Aceptar la misma posición sin cambiarla y rechazar retrocesos. La bandeja ofrece solo el siguiente paradero vigente. Operar con el vehículo detenido.

viaje-conductor.test.js: opciones libres, conflictos, avance y cierre transaccional; voybus.spec.ts: inicia, avanza y confirma el cierre.

### RF15 Reconocer y atender solicitudes

Estado de implementación · Implementado

Operación del conductor · Conductor autenticado

Desde su bandeja, el conductor puede reconocer o marcar atendida una solicitud pendiente, o atender una reconocida. La transición persiste actor, estado y fecha. El comprobante refleja el cambio y las atendidas salen de la bandeja activa.

Validación y aceptación. Repetir el mismo estado conserva el resultado. Rechazar transiciones inválidas y solicitudes de otro conductor. Confirmar Atendida y operar con el vehículo detenido.

viaje-conductor.test.js: titularidad, transiciones y comprobante; voybus.spec.ts: Reconocida y Atendida en la bandeja.

## 6 Administración

El administrador mantiene la red, los vehículos y las cuentas desde sus pantallas. RF36 documenta el estado publicado de líneas. RF40, RF41, RF44 y RF45 cubren turnos, incidencias, monitoreo y comunicados.

### RF16 Mantener la red de transporte

Estado de implementación · Implementado

Administración · Administrador autenticado

Desde Red, el administrador crea, edita o desactiva líneas, recorridos y paraderos, y guarda sus secuencias. El catálogo refleja los cambios y las ocurrencias históricas referenciadas se conservan.

Validación y aceptación. Rechazar códigos duplicados, posiciones repetidas y coordenadas inválidas. Bloquear cambios de secuencia cuando el recorrido está en servicio y la desactivación de una línea con servicios activos.

admin.test.js: altas, edición, desactivación y secuencias que conservan ocurrencias referenciadas. Pantalla Red del administrador.

### RF17 Mantener vehículos

Estado de implementación · Implementado

Administración · Administrador autenticado

Desde Vehículos, el administrador registra, edita y activa o desactiva vehículos con patente y código de vinculación únicos. Los servicios históricos se conservan.

Validación y aceptación. Rechazar patente o código duplicados y la desactivación de un vehículo con servicio activo. El código solo identifica el vehículo para vincular un viaje.

admin.test.js: registro, edición y desactivación con historial; admin.spec.ts: vehículo duplicado en pantalla Vehículos.

### RF18 Administrar usuarios y roles

Estado de implementación · Implementado

Administración · Administrador autenticado

Desde Usuarios, el administrador consulta cuentas, crea conductores y cambia roles o estado de activación. Los cambios registran actor, fecha y valores. La respuesta omite contraseñas y hashes.

Validación y aceptación. Rechazar correo duplicado, roles desconocidos, cambios al último administrador activo que lo dejen sin ese rol y cambios de rol o desactivación de un conductor en servicio. Validar el estado de cuenta vigente en las peticiones protegidas.

admin.test.js: alta, revocación y auditoría de rol; admin.spec.ts: crear conductor, confirmar desactivación y Deshacer.

## 7 Requisitos no funcionales

Los requisitos siguientes especifican condiciones de calidad verificables en la aplicación y en el entorno de demostración.

### RNF01 Seguridad de acceso

El servidor verifica JWT HS256, emisor, audiencia, caducidad, versión de sesión, cuenta activa y rol. Las operaciones comprueban propiedad o asignación cuando corresponde. Las contraseñas nuevas se derivan con scrypt asíncrono. Un worker verifica los hashes bcrypt heredados y el primer ingreso correcto migra el hash a scrypt sin revocar sesiones. La renovación sigue RF22 y los límites de SMS siguen RF20.

Verificar cookie HttpOnly en web y SecureStore en móvil. Intentar acceder con token alterado, vencido, de cuenta inactiva o de rol o propietario distinto. Verificar los límites del código SMS y la renovación.

Implementado · integration.test.js: firma, vencimiento, permisos, cookie e ingreso concurrente con migración bcrypt a scrypt. auth-providers.test.js: renovación y límites de SMS.

### RNF02 Datos sensibles

Las respuestas de cuenta no deben incluir hashes, contraseñas ni secretos de proveedores. Las credenciales de sesión se entregan mediante el mecanismo de autenticación. Los secretos se configuran por entorno. El código de verificación solo puede mostrarse en consola en modo dev. Fuera de desarrollo debe usarse HTTPS.

Inspeccionar respuestas y registros de API y proveedores, configuración HTTPS y secreto JWT de producción. Usar datos ficticios en las pruebas.

Implementado · integration.test.js: respuestas sin secretos; auth-providers.test.js: Twilio sin registrar el código. Con NODE_ENV=production la API exige HTTPS detrás de un proxy TLS: una petición HTTP recibe 426 HTTPS_REQUERIDO sin procesar credenciales y una HTTPS recibe Strict-Transport-Security (https.test.js). Solo /api/health responde por HTTP para el balanceador.

### RNF03 Tiempo de respuesta

En el entorno documentado y con 20 usuarios concurrentes, el percentil 95 de las consultas de catálogo y creación/lectura de solicitudes debe ser menor o igual a 2 segundos, excluyendo carga inicial de la app.

Verificación: Ejecutar 100 operaciones válidas por tipo, conservar tiempos, tasa de error y configuración del equipo/red. La propagación a RF14 debe ocurrir en hasta 7 segundos con la vista abierta y conectada.

Implementado · RNF03-carga.md registra 20 clientes concurrentes, 100 operaciones por tipo y cero errores. En p95 aislado y mixto final, respectivamente, los resultados fueron líneas 39,95 y 41,94 ms, mapa 185,61 y 45,42 ms, vehículos 37,82 y 43,21 ms, llegadas 136,50 y 43,10 ms, login 477,62 y 551,71 ms, y viaje actual 80,25 y 41,43 ms. La medición del 13-12-2026 agrega 100 pasajeros vinculados: crear solicitud tuvo p95 de 65,50 ms y leer el comprobante, 29,96 ms, sin errores. Las 100 solicitudes llegaron a la bandeja del conductor, consultada cada 5 s, en 5,08 s como máximo.

### RNF04 Consistencia

Un reinicio del servidor conserva los registros confirmados. Las restricciones y transacciones garantizan un servicio activo por vehículo y conductor, un vínculo activo por pasajero, una solicitud activa por vínculo y un aviso activo por pasajero.

Verificación: Crear, reiniciar y consultar. Ejecutar envíos simultáneos y reintentos; comprobar un solo registro y ausencia de filas incompletas.

Implementado · integration.test.js: reintentos concurrentes, restricciones y reinicio real; migration.test.js: migración repetible.

## 7 Requisitos no funcionales continuación

### RNF05 Uso y accesibilidad

Los flujos deben admitir texto al 150 % en teléfono y conservar el objetivo del diseño v2 de uso al 200 %. Deben ofrecer etiquetas, errores textuales, estado explícito, foco visible y objetivos táctiles de al menos 48 unidades. Los pares de texto normal deben alcanzar 4,5:1 y los de texto grande y controles, 3:1 en ambos temas.

Verificar teclado, contraste, movimiento reducido y ausencia de desborde en web. Complementar con texto al 150 % y recorrido con VoiceOver y TalkBack en teléfono. El caso web de 195 px comprueba reflujo y la prueba de lector queda abierta en P18.

Parcial · a11y.spec.ts: contraste, controles de 48, foco y movimiento reducido. P18 pendiente en teléfono.

### RNF06 Recuperación

Ante una petición sin respuesta por 10 segundos, mostrar error recuperable. Conservar el contexto útil sin confirmar operaciones inciertas y reutilizar la clave de idempotencia al reintentar RF09.

Verificación: Cortar y restaurar la conexión durante la creación y lectura. Debe recuperarse el estado persistido sin duplicar solicitudes.

Implementado · front/src/api.ts: cancelación a los 10 s; voybus.spec.ts: envío incierto y reintento; integration.test.js: respuesta perdida.

### RNF07 Reproducibilidad

Documentar requisitos, instalación, configuración, migración, datos de prueba y arranque de ambas aplicaciones. El mismo conjunto de prueba debe poder reconstruirse en una base exclusiva de demostración.

Verificación: Otra persona prepara el proyecto siguiendo el README y ejecuta los nueve casos sin pasos importantes omitidos. Declarar rama y commit de la versión probada.

Implementado · README.md documenta Node.js 24, instalación, variables, migración, seed, arranque y pruebas. seed.test.js y migration.test.js comprueban la repetibilidad.

### RNF08 Mantenibilidad

Separar presentación móvil, rutas, validación, lógica de negocio y acceso a datos. Vincular cada ID con su módulo y casos de prueba sin agregar capas que no aporten una responsabilidad distinta.

Verificación: Inspeccionar la estructura y localizar la implementación y las pruebas de cada ID. Esta condición se evalúa sobre el código que exista.

Implementado · backend/src y front/src: módulos de presentación, rutas, servicios y datos; integration.test.js y voybus.spec.ts ejercitan el flujo integrado.

### RNF09 Fidelidad de los trazados GTFS

La simplificación del trazado debe conservar su forma con una desviación máxima de 5 m. Los paraderos deben quedar a 40 m o menos del trazado de su recorrido.

Verificar con la extracción y los datos versionados. gtfs.test.js: desviación ≤ 5 m y paraderos a ≤ 40 m de su trazado.

## 8 Modelo relacional vigente

La referencia es backend/src/database/schema.sql. SQLite aplica las claves foráneas y los índices únicos parciales. La migración conserva identificadores y datos al incorporar nuevos métodos de acceso.

### Relaciones principales

linea 1:N recorrido 1:N recorrido_paradero N:1 paradero. servicio une vehículo, conductor y recorrido. vinculo_viaje une pasajero y servicio. solicitud_parada referencia el vínculo y una ocurrencia de su recorrido. Una solicitud admite varios eventos con actor opcional. aviso_espera une pasajero, paradero y, cuando se selecciona, línea. turno une conductor, vehículo y recorrido, y servicio.turno_id lo enlaza con el servicio iniciado. incidencia referencia vehículo, conductor, servicio opcional y administrador que resuelve. comunicado referencia al administrador creador y una línea opcional. El diagrama y su explicación están en docs/entrega3/modelo-relacional.md.

### Decisiones que evitan ambigüedades

posicion_vehiculo pertenece a servicio. favorito asocia usuario y línea con recorrido opcional. El usuario tiene como máximo una foto, una preferencia por tipo de aviso y un registro idempotente por operación y clave. linea_estado_evento vincula la línea y su administrador. usuario_admin_evento conserva los IDs del usuario y administrador y los valores del cambio. reporte admite un usuario opcional que pasa a NULL al eliminarse el titular.

La geometría GTFS se conserva en los datos versionados. Las preferencias de tema, mapa y accesibilidad se conservan en el cliente.

## 9 Diccionario y restricciones de datos

SQLite usa INTEGER para IDs y valores 0/1, TEXT para cadenas y fechas, REAL para coordenadas y BLOB para la foto. PK indica clave primaria, FK clave foránea y UQ unicidad. Los campos marcados como opcionales admiten NULL.

| Entidad | Campos y restricciones |
| --- | --- |
| usuario | id INTEGER PK autoincremental, nombre TEXT, correo TEXT opcional UQ COLLATE NOCASE, password_hash TEXT opcional (scrypt N=32768, r=8, p=1 con sal aleatoria. Los hashes bcrypt se migran al primer ingreso válido), rol TEXT (pasajero, conductor, administrador), activo INTEGER 0/1 (1), creado_en TEXT, sesion_version INTEGER (0), idioma TEXT (es, en; es por defecto), telefono TEXT opcional UQ, google_sub TEXT opcional UQ, google_auto_link INTEGER 0/1 (1). |
| linea | id INTEGER PK, codigo TEXT UQ, nombre TEXT, activa INTEGER 0/1 (1), color y color_texto TEXT opcionales, electrica INTEGER 0/1 (0), estado TEXT (activa, inactiva, temporal), fuente TEXT opcional y modo_estado TEXT (auto, manual; manual por defecto). |
| recorrido | id INTEGER PK, linea_id INTEGER FK linea, nombre, sentido, origen y destino TEXT, activo INTEGER 0/1 (1), codigo TEXT opcional, variante INTEGER 0/1 (0). |
| paradero | id INTEGER PK, codigo TEXT UQ, nombre TEXT, latitud REAL entre -90 y 90, longitud REAL entre -180 y 180, activo INTEGER 0/1 (1). |
| recorrido_paradero | id INTEGER PK, recorrido_id INTEGER FK recorrido, paradero_id INTEGER FK paradero, posicion INTEGER positiva, vigente INTEGER 0/1 (1). La migración crea UQ por recorrido_id y posicion para filas vigentes. |
| vehiculo | id INTEGER PK, patente y codigo_vinculacion TEXT UQ, activo INTEGER 0/1 (1), estado_operativo TEXT (operativo, con_falla, fuera_de_servicio; operativo por defecto). |
| servicio | id INTEGER PK, vehiculo_id, conductor_id y recorrido_id INTEGER FK a vehiculo, usuario y recorrido, estado TEXT (activo, finalizado), ultima_posicion INTEGER ≥ 0 (0), inicio TEXT, fin TEXT opcional, turno_id INTEGER FK turno opcional. |
| vinculo_viaje | id INTEGER PK, pasajero_id y servicio_id INTEGER FK a usuario y servicio, estado TEXT (activo, cerrado), inicio TEXT, fin TEXT opcional. |
| solicitud_parada | id INTEGER PK, vinculo_id y destino_id INTEGER FK a vinculo_viaje y recorrido_paradero, clave_idempotencia TEXT, estado TEXT (pendiente, reconocida, atendida, cancelada, expirada), creada_en y actualizada_en TEXT. UQ vinculo_id y clave_idempotencia. |
| evento_solicitud | id INTEGER PK, solicitud_id INTEGER FK solicitud_parada, actor_id INTEGER FK usuario opcional, estado_anterior TEXT opcional, estado_nuevo y fecha TEXT. |
| aviso_espera | id INTEGER PK, pasajero_id INTEGER FK usuario con ON DELETE CASCADE, paradero_id INTEGER FK paradero, linea_id INTEGER FK linea opcional, estado TEXT (activo, atendido, cancelado, expirado), creado_en y vence_en TEXT. UQ parcial por pasajero activo. |
| post_idempotencia | usuario_id INTEGER FK usuario con ON DELETE CASCADE, operacion, clave, huella y respuesta TEXT. PK compuesta por usuario_id, operacion y clave. Huella SHA-256 del cuerpo normalizado y resultado serializado como JSON. |
| posicion_vehiculo | id INTEGER PK, servicio_id INTEGER FK servicio, latitud y longitud REAL con rangos de paradero, medida_en TEXT, origen TEXT (simulacion, gps; gps por defecto). |
| favorito | id INTEGER PK, usuario_id, linea_id y recorrido_id INTEGER FK a usuario, linea y recorrido, este último opcional, creado_en TEXT. Unicidad por usuario y línea sin recorrido, y por usuario, línea y recorrido cuando existe. |
| usuario_foto | usuario_id INTEGER PK y FK usuario, tipo TEXT (image/jpeg, image/png), datos BLOB de hasta 524288 bytes y actualizada_en TEXT. |
| preferencia_notificacion | usuario_id INTEGER FK usuario, tipo TEXT (estado_linea_favorita, solicitud), activa INTEGER 0/1. PK usuario_id y tipo. |
| linea_estado_evento | id INTEGER PK, linea_id y admin_id INTEGER FK a linea y usuario, estado_anterior y estado_nuevo TEXT (activa, inactiva, temporal), fecha TEXT, modo_anterior y modo_nuevo TEXT opcionales (auto, manual). |
| usuario_admin_evento | id INTEGER PK, usuario_id y admin_id INTEGER obligatorios sin FK declarada, accion TEXT (creacion, actualizacion), anterior TEXT opcional, nuevo TEXT obligatorio y fecha TEXT. Los valores anterior y nuevo se guardan en JSON. |
| reporte | id INTEGER PK, usuario_id INTEGER FK usuario opcional con ON DELETE SET NULL, tipo TEXT (error, sugerencia, otro), mensaje TEXT de 10 a 1000 caracteres, plataforma y version_app TEXT opcionales, creado_en TEXT, estado TEXT (nuevo, revisado; nuevo por defecto). |
| turno | id INTEGER PK, conductor_id, vehiculo_id, recorrido_id y creado_por INTEGER FK a usuario, vehiculo, recorrido y usuario, inicio TEXT, fin TEXT con CHECK fin > inicio, estado TEXT (programado, en_curso, completado, cancelado; programado por defecto), creado_en TEXT. Índices por conductor e inicio y por vehículo e inicio. |
| incidencia | id INTEGER PK, vehiculo_id y conductor_id INTEGER FK, servicio_id INTEGER FK opcional, tipo TEXT (falla_mecanica, accidente, congestion, desvio, aseo, otro), gravedad TEXT (baja, media, alta), descripcion TEXT de hasta 500 caracteres, estado TEXT (abierta, resuelta), creada_en TEXT, resuelta_en TEXT y resuelta_por INTEGER FK usuario opcionales. Índice por vehículo y estado. |
| comunicado | id INTEGER PK, titulo TEXT de 3 a 80 caracteres, mensaje TEXT de 10 a 500, audiencia TEXT (todos, pasajeros, conductores), linea_id INTEGER FK linea opcional, activo INTEGER 0/1 (1), inicio TEXT, fin TEXT opcional, creado_por INTEGER FK usuario, creado_en TEXT. |

Los índices únicos parciales operan sobre servicio activo por vehículo y conductor, vínculo activo por pasajero, solicitud pendiente o reconocida por vínculo y aviso activo por pasajero. Los índices de consulta cubren servicio del vínculo, servicio y fecha de posición, y línea e ID del evento de estado.

El no solape de turnos, la duración máxima de 12 h y la ventana de inicio se validan en la transacción de RF40. La pertenencia de un destino al recorrido del servicio y su posición futura se validan en la transacción de RF09. Las claves foráneas aseguran la existencia de las referencias.

## 10 Trazabilidad técnica

Las rutas están bajo /api. La tabla enlaza los requisitos con sus contratos. La matriz con criterio, evidencia y resultado por ID está en docs/entrega3/matriz-trazabilidad.xlsx.

| ID | Contrato REST o pantalla | Datos y caso de uso |
| --- | --- | --- |
| RF01 | POST /api/auth/registro | usuario · alta de pasajero |
| RF02 | POST /api/auth/login | usuario · ingreso y rol |
| RF03 | POST /api/auth/logout | Identidad y acceso · Usuario autenticado · RF02, RF19 o RF20 |
| RF04 | GET /api/red/lineas | linea · consulta del catálogo |
| RF05 | GET /api/red/lineas/:id/recorridos | recorrido · elección del sentido |
| RF06 | GET /api/red/recorridos/:id/paraderos | recorrido_paradero y paradero · secuencia |
| RF07 | GET /api/red/vehiculos | Mapa · Visitante o usuario autenticado |
| RF08 | POST /api/viaje/vincular y GET /api/viaje/actual | vehiculo, servicio y vinculo_viaje · vínculo |
| RF09 | POST /api/viaje/solicitudes | solicitud_parada · creación idempotente |
| RF10 | GET /api/viaje/solicitudes/:id | solicitud_parada · comprobante |
| RF11 | POST /api/viaje/solicitudes/:id/cancelar | Viaje y solicitudes · Pasajero autenticado |
| RF12 | POST /api/viaje/desvincular | Viaje y solicitudes · Pasajero autenticado |
| RF13 | GET /api/conductor/opciones; POST /api/conductor/servicio y sus subrutas /avance y /cerrar | Operación del conductor · Conductor autenticado |
| RF14 | GET /api/conductor/servicio/solicitudes | servicio y solicitud_parada · bandeja |
| RF15 | PATCH /api/conductor/solicitudes/:id | Operación del conductor · Conductor autenticado |
| RF16 | GET, POST y PATCH /api/admin/lineas, /recorridos y /paraderos; GET y PUT /api/admin/recorridos/:id/paraderos | Administración · Administrador autenticado |
| RF17 | GET y POST /api/admin/vehiculos; PATCH /api/admin/vehiculos/:id | Administración · Administrador autenticado |
| RF18 | GET /api/admin/usuarios; POST /api/admin/conductores; PATCH /api/admin/usuarios/:id | Administración · Administrador autenticado |
| RF19 | GET /api/auth/proveedores y POST /api/auth/google | Identidad y acceso · Usuario · Proveedor habilitado |
| RF20 | POST /api/auth/telefono/codigo, /api/auth/telefono/verificar y /api/auth/telefono/registro | Identidad y acceso · Usuario · Proveedor habilitado |
| RF21 | POST /api/auth/registro y /api/auth/google | Identidad y acceso · Usuario · RF01 o RF19 |
| RF22 | Middleware de autenticación de todas las rutas protegidas | Identidad y acceso · Usuario activo · RF02, RF19 o RF20 |
| RF23 | GET /api/red/mapa, /api/red/vehiculos y /api/red/paraderos/:id/llegadas | Mapa · Visitante o usuario · RF07 y RF24 |
| RF24 | GET /api/red/mapa; backend/scripts/gtfs-extract.cjs | Red y mapa · Visitante o usuario · Catálogo GTFS cargado |
| RF25 | Mapa y Líneas; consultas GET /api/red/mapa y /api/red/paraderos/:id/llegadas | Mapa · Visitante o usuario · RF23 |
| RF26 | Mapa; expo-location en móvil y geolocalización del navegador en web | Mapa · Visitante o usuario · Permiso y geo­localización disponibles |
| RF27 | GET y POST /api/favoritos; DELETE /api/favoritos/:id | Favoritos · Visitante o pasajero |
| RF28 | GET/PATCH /api/auth/me; GET/PUT/DELETE /api/auth/me/foto; GET /api/viaje/historial; POST /api/auth/contrasena | Perfil · Usuario autenticado |
| RF29 | Subrutas de /api/auth/me: /google, /telefono, /correo, /correo/codigo y /cerrar-sesiones | Perfil · Usuario autenticado |
| RF30 | Mapa y accesibilidad; AccessibilitySettings.tsx y preferences.tsx | Ajustes · Visitante o usuario autenticado |
| RF31 | GET /api/auth/me/datos, DELETE /api/auth/me y DELETE /api/viaje/historial | Perfil · Usuario autenticado; borrado de historial y de cuenta solo para pasajeros |
| RF32 | POST /api/reportes, GET /api/admin/reportes y PATCH /api/admin/reportes/:id | Ayuda y acerca de · Visitante o usuario; revisión por administrador |
| RF33 | Perfil, Ajustes y front/src/theme.tsx | Apariencia · Visitante o usuario |
| RF34 | Perfil y Ajustes; PATCH /api/auth/me/preferencias | Preferencias · Visitante o usuario |
| RF35 | Componentes React Native, front/src/motion.ts y pantallas de la aplicación | Interfaz · Visitante o usuario |
| RF36 | PATCH /api/admin/lineas/:id/estado y GET /api/admin/lineas/eventos | Administración · Administrador autenticado |
| RF37 | PATCH /api/auth/me/preferencias y Preferencias en Perfil | Preferencias · Usuario autenticado |
| RF38 | GET /api/viaje/cercanas; POST /api/viaje/vincular-cercania | Mi viaje · posicion_vehiculo, servicio y vinculo_viaje |
| RF39 | POST /api/viaje/avisos; GET y DELETE /api/viaje/avisos/actual; GET /api/conductor/servicio/solicitudes | Mapa y bandeja · aviso_espera |
| RF40 | GET, POST y PATCH /api/admin/turnos; GET /api/conductor/turnos; POST /api/conductor/servicio con turno_id | turno y servicio · asignación e inicio |
| RF41 | PUT /api/conductor/vehiculo/estado; GET /api/conductor/incidencias; GET y PATCH /api/admin/incidencias | vehiculo e incidencia · estado y resolución |
| RF42 | POST /api/conductor/servicio/posicion | posicion_vehiculo con origen gps |
| RF43 | Mostrar QR del conductor y del vehículo; Escanear QR en Mi viaje; POST /api/viaje/vincular | vehiculo.codigo_vinculacion y vinculo_viaje |
| RF44 | GET /api/admin/monitoreo | servicio, turno, incidencia, solicitud_parada y posicion_vehiculo · lectura |
| RF45 | GET, POST y PATCH /api/admin/comunicados; GET /api/comunicados; bandeja del conductor | comunicado · publicación y lectura |

### Entradas mínimas

RF01 recibe nombre, correo, contrasena y confirmacion. RF02 recibe correo y contrasena. RF08 recibe codigo_vehiculo. RF09 recibe destino_id y clave_idempotencia. RF10 recibe el ID de solicitud. RF14 resuelve el servicio por identidad del conductor.

### Respuestas y errores comunes

200 para consultas, ingreso y reintentos idempotentes, 201 para altas, 204 para operaciones sin cuerpo. Los errores pueden indicar campo inválido (400), sesión no válida (401), rol no permitido (403), recurso inexistente o ajeno (404), conflicto (409), límite de intentos o de frecuencia (429), precisión insuficiente (422) o proveedor sin configurar (503).

### Contratos de la Entrega 3 (RF40–RF45)

Rutas bajo /api. Las fechas viajan en ISO 8601 UTC (por ejemplo 2026-12-09T12:00:00Z). Un campo inválido devuelve 400 DATOS_INVALIDOS con el objeto campos, que indica el problema de cada campo. Los permisos se aplican con los middlewares auth, admin y driver de backend/src/routes/index.js. La fuente del contrato es .orquestar/tareas/entrega3-contrato.md y los tipos están en front/src/types.ts.

| Método y ruta | Rol | Cuerpo o parámetros | Respuesta | Errores propios |
| --- | --- | --- | --- | --- |
| GET /admin/turnos | Administrador | desde y hasta opcionales (ISO); por omisión, desde ayer hasta 7 días después | 200 { turnos: Turno[] } ordenados por inicio | 400 |
| POST /admin/turnos | Administrador | conductor_id, vehiculo_id, recorrido_id, inicio, fin | 201 { turno } | 404 CONDUCTOR_NO_DISPONIBLE, VEHICULO_NO_DISPONIBLE, RECORRIDO_NO_DISPONIBLE; 409 TURNO_SOLAPADO, VEHICULO_FUERA_DE_SERVICIO |
| PATCH /admin/turnos/:id | Administrador | Los mismos campos, todos opcionales, o estado: cancelado | 200 { turno } | 404 REGISTRO_NO_ENCONTRADO; 409 TURNO_NO_EDITABLE, TURNO_SOLAPADO |
| GET /conductor/turnos | Conductor | — | 200 { turnos } propios no cancelados, desde ayer hasta 7 días después | — |
| POST /conductor/servicio | Conductor | turno_id, o vehiculo_id y recorrido_id como antes | { servicio, creado } con servicio.turno_id; repetir el pedido devuelve el mismo servicio | 409 TURNO_FUERA_DE_HORARIO (fuera de [inicio − 30 min, fin]), VEHICULO_FUERA_DE_SERVICIO, CONDUCTOR_OCUPADO |
| PUT /conductor/vehiculo/estado | Conductor con servicio activo | estado_operativo (operativo, con_falla o fuera_de_servicio); si no es operativo, tipo, gravedad y descripcion opcional de hasta 500 caracteres | 200 { estado_operativo, incidencia: Incidencia o null } | 409 SIN_SERVICIO |
| GET /conductor/incidencias | Conductor | — | 200 { incidencias } propias de los últimos 7 días | — |
| GET /admin/incidencias | Administrador | estado opcional: abierta o resuelta | 200 { incidencias } | 400 |
| PATCH /admin/incidencias/:id | Administrador | estado: resuelta (idempotente) | 200 { incidencia }; si no quedan abiertas, el vehículo vuelve a operativo | 404 REGISTRO_NO_ENCONTRADO |
| POST /conductor/servicio/posicion | Conductor con servicio activo | latitud, longitud, precision opcional (m) | 204 sin cuerpo; guarda posicion_vehiculo con origen gps | 409 SIN_SERVICIO; 422 PRECISION_INSUFICIENTE (más de 100 m); 429 DEMASIADAS_POSICIONES (menos de 2 s desde la anterior) |
| POST /viaje/vincular | Pasajero | codigo_vehiculo, leído del QR voybus:vincular:<codigo> o escrito a mano | Igual que RF08 | Igual que RF08 |
| GET /admin/monitoreo | Administrador | — | 200 { generado_en, resumen, servicios: ServicioMonitor[], incidencias abiertas, turnos_atrasados } | — |
| GET /admin/comunicados | Administrador | — | 200 { comunicados } (todos) | — |
| POST /admin/comunicados | Administrador | titulo (3 a 80), mensaje (10 a 500), audiencia (todos, pasajeros o conductores), linea_id, inicio y fin opcionales | 201 { comunicado } | 400 DATOS_INVALIDOS, también si linea_id no existe |
| PATCH /admin/comunicados/:id | Administrador | activo, titulo, mensaje o fin, todos opcionales | 200 { comunicado } | 404 REGISTRO_NO_ENCONTRADO |
| GET /comunicados | Visitante o usuario | linea_id opcional | 200 { comunicados } vigentes para el rol; el visitante cuenta como pasajero | — |
| GET /conductor/servicio/solicitudes | Conductor | — | La bandeja de RF14 agrega servicio.turno_id, servicio.estado_operativo y comunicados para conductores | Igual que RF14 |
| GET /admin/vehiculos | Administrador | — | Igual que RF17, con estado_operativo e incidencias_abiertas por vehículo | — |

El resumen del monitoreo trae servicios_activos, vehiculos_operativos, vehiculos_con_falla, vehiculos_fuera_de_servicio, incidencias_abiertas, solicitudes_activas, turnos_hoy y turnos_sin_iniciar. turnos_hoy se cuenta en la zona America/Santiago. Un turno figura como atrasado si sigue programado 15 minutos después de su inicio. Cada ServicioMonitor indica la última posición, su origen (gps o simulacion) y si es fresca (menos de 30 s). Si un servicio recibió GPS real en los últimos 30 s, el simulador no escribe sobre él.

Un comunicado es visible si está activo, ya empezó, no ha terminado y su audiencia corresponde al rol. Si tiene línea, solo aparece a quien consulta esa línea o va en un servicio de ella.

### Ubicación del código

backend/src/routes/index.js declara las rutas y los permisos. backend/src/controllers, services, middlewares y models implementan los contratos. front/src contiene pantallas y cliente API. La evidencia reside en backend/test y e2e.

## 11 Datos de prueba y demostración

Las pruebas funcionales usan datos ficticios en SQLite. El seed de demostración carga la red GTFS y prepara usuarios, vehículos y servicios de prueba. El seed está bloqueado en producción.

| Dato | Configuración de prueba |
| --- | --- |
| Usuarios | Pasajeros activos y una cuenta inactiva para acceso denegado; conductor asignado y administrador del seed. Correos de prueba en example.test. |
| Red | GTFS Antofagasta20250307, con 13 líneas base, variantes, dos sentidos donde corresponda y coordenadas publicadas. Los fixtures de integración usan también líneas ficticias. |
| Paraderos | Elegir posiciones futura, pasada y de un recorrido distinto. Usar una ocurrencia repetida para verificar el orden. |
| Vehículos y servicios | Servicios activos del seed para el viaje por código. La flota virtual del mapa y las posiciones de muestra se identifican como simuladas. |
| Variantes de solicitud | Crear una pendiente por RF09. Preparar estados reconocida, atendida, cancelada y expirada para probar lectura, propiedad y filtros. |
| Turnos, incidencias y comunicados | conductor@example.test tiene un turno que se puede iniciar ahora y otro para mañana. conductor2@example.test tiene uno hoy y hay un turno atrasado sin iniciar. Hay una incidencia abierta con el vehículo con falla y otra resuelta. Hay un comunicado para todos y otro para una línea. |

### Orden de la demostración

Mostrar registro e ingreso (RF01–RF02), red de transporte (RF04–RF06), vinculación, destino y comprobante (RF08–RF10), y la misma solicitud en la sesión del conductor (RF14). Luego mostrar Mapa, Favoritos, Perfil y Estado de líneas con el origen simulado visible. Para Entrega 3, mostrar turno, inicio desde el turno, QR, GPS del conductor, estado del vehículo, monitoreo y comunicados con dos navegadores. El guion está en docs/entrega3/GUION_VIDEO.md.

### Pruebas y registro de resultados

Registrar por caso ID, datos de entrada, resultado esperado, resultado observado, fecha, evidencia y versión probada. El historial del 28-11-2026 registra 88 pruebas de servidor, verificación de tipos y 70 E2E para la integración de acceso, perfil y mapa. Ese resultado corresponde a dicha integración.

En la demostración, mostrar cancelación y cierre desde Mi viaje, gestión del servicio en la bandeja y administración de cuentas, vehículos y red. Para cercanía y espera, usar una ubicación de prueba compatible y señalar el origen simulado de las posiciones.

## 12 Control de cambios y validaciones pendientes

| Versión | Fecha | Cambio | Estado |
| --- | --- | --- | --- |
| 1.0 | 11-11-2026 | Línea base con 18 RF, 8 RNF y nueve requisitos seleccionados para Entrega 2. | Propuesta |
| 3.0 | 28-11-2026 | Estado por requisito, acceso y sesiones, mapa GTFS, favoritos, perfil y ajustes. Modelo y trazabilidad actualizados. Alcance pendiente del viaje, administración, perfil y calidad. | Entrega 3 |
| 3.1 | 28-11-2026 | Viaje por cercanía, aviso de espera, operación del conductor, administración, perfil, doble verificación, idempotencia, migración scrypt y resultados de carga. | Entrega 3 |
| 3.2 | 09-12-2026 | RF40–RF45, RN18, tablas turno, incidencia y comunicado, cambios desde Entrega 2 por ID, requisitos por módulo y matriz de trazabilidad. Contratos REST de RF40–RF45 con cuerpos, respuestas y errores (sección 10), tabla de tokens de color Costa y Pulso con sus variantes de alto contraste y colores de los estados nuevos. Revisión del 13-12-2026: RF26, RNF02 y RNF03 pasan a Implementado (pruebas de ubicación, HTTPS en producción y carga de solicitudes). | Entrega 3 final |

La v3.1 incorpora RF38, RF39, RN16 y RN17. La v3.2 incorpora RF40 a RF45 y RN18. La tabla registra las verificaciones pendientes.

| Referencia | Trabajo pendiente | Motivo o evidencia de cierre |
| --- | --- | --- |
| RF26, RF38–RF39 · P01 | Probar en iPhone el mapa, ubicación y permisos, vínculo por cercanía y aviso de espera. | En web ubicacion.spec.ts cubre los permisos y el centrado; falta el dispositivo. |
| RF19–RF20, RF29 | Probar Google, Twilio y Resend con credenciales reales. Para Google nativo, usar una compilación de desarrollo. | Las pruebas emplean proveedores simulados o modo dev. |
| RF24 · P02 | Revisar en terreno los 16 tramos marcados en docs/designs/gtfs-tramos.md. | Capturas y contraste con el mapa base. Priorizar 103Y1, 108 Ida, 129 Ida y 107N. |
| RF35, RNF05 · P18 | Probar texto al 150 %, foco y movimiento reducido en teléfono, y completar recorridos con VoiceOver y TalkBack. | La evidencia automatizada cubre web. |
| RF37 | Comprobar entrega de ambos avisos locales en teléfono. | Verificar permisos aceptados y denegados. |
| RF42–RF43 | Probar el envío de GPS durante un recorrido real y el escaneo del QR con la cámara de un teléfono. | Las pruebas envían posiciones y textos QR sin dispositivo. |
| Aprobación del cliente | Registrar envío y respuesta del alcance E3, la paleta Costa/Pulso y el logo. | Sin evidencia en el repositorio; ver Aprobaciones del cliente. |
| Datos de operación | Actualizar los datos cuando se publique un GTFS oficial vigente. | El catálogo usa Antofagasta20250307 y advierte el desvío de la 129. |

### Registro de decisiones y validaciones

El contrato de acceso y el de perfil quedaron acordados el 28-11-2026. Registrar junto al ID la fecha, versión, resultado y evidencia de cada prueba pendiente. Los cambios de alcance posterior deben quedar en el control de cambios.

### Fuentes del proyecto

Fuentes del proyecto. ERS Entrega 2 v1, README.md, historial 689e4f1..HEAD, backend/src/routes/index.js, backend/src/database/schema.sql, backend/test, e2e, .orquestar/tareas/viaje-contrato.md, .orquestar/tareas/confirmaciones-contrato.md, docs/entrega3/RNF03-carga.md, docs/designs/gtfs-tramos.md, docs/designs/premium-motion.md, .orquestar/tareas/entrega3-contrato.md y docs/entrega3/modelo-relacional.md.

## Anexo Preparación de la entrega 3

La presentación debe identificar el flujo base, las ampliaciones verificadas y los trabajos pendientes. Usar datos de prueba y declarar el origen del catálogo y de las posiciones.

| Evidencia | Preparación para la entrega |
| --- | --- |
| ERS y flujo base | Usar la matriz de estado e indicar los nueve IDs del flujo integrado. |
| Mapa y catálogo | Mostrar posición simulada, filtro, trazado, paradero, atribución y advertencia de vigencia. |
| Cuenta y preferencias | Mostrar ingreso, favoritos y subpantallas disponibles. Registrar las verificaciones de proveedor y dispositivo. |
| Modelo relacional | Usar docs/entrega3/modelo-relacional.png y explicar turno, incidencia y comunicado además de servicio, destino y solicitud. |
| Seguimiento | Usar PLANIFICACION_CIERRE.md, gantt.png, TABLERO.md y matriz-trazabilidad.xlsx. |
| Video | Seguir GUION_VIDEO.md: pasajero, conductor y administrador con el mismo ID de solicitud y declarar las limitaciones. |
| Repositorio y ejecución | Registrar rama y commit de la versión presentada y usar base exclusiva de pruebas. |
| Calidad | Registrar pruebas, fallos y capturas para los flujos demostrados. |

### Definición de requisito completo

Un ID se considera implementado cuando existe código y un caso de prueba pertinente para el comportamiento especificado. Para la demostración, registrar el resultado en la versión que se ejecuta y su evidencia observable.

Antes de la demostración, identificar la rama, el commit y los cambios locales incluidos. Las verificaciones pendientes se mantienen en el control de cambios.
