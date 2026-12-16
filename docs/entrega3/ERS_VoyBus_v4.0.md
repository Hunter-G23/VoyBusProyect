# Especificación de Requerimientos de Software

VoyBus, Entrega 3

| Control | Valor |
| --- | --- |
| Versión y fecha | 4.0, 13 de diciembre de 2026 |
| Equipo | Juan Gómez y Benjamín Gutiérrez |
| Profesor y ayudante | José Benítez Rojas y Diego Cortés |
| Alcance | 21 requerimientos funcionales y 7 no funcionales |

## Contexto

VoyBus es una aplicación móvil para el transporte público de Antofagasta. Permite consultar las líneas de micro, ver en un mapa dónde van los buses, subirse a una micro de forma digital y pedir la parada sin tocar el timbre. Los conductores reciben esas solicitudes durante su recorrido, gestionan su turno y el estado de su vehículo. La administración mantiene la red, la flota, los usuarios y los turnos, y monitorea la operación en vivo. La solución debe funcionar en teléfonos iOS y Android, ser accesible y mantener la misma información para los tres roles.

En la Tabla 1 se describen los roles del sistema.

Tabla 1. Roles y usuarios

| Rol | Descripción |
| --- | --- |
| Visitante | Persona sin cuenta. Puede consultar líneas, recorridos, paraderos y micros en el mapa, y guardar favoritos en su teléfono. |
| Pasajero | Usuario registrado. Además de lo anterior, se vincula a la micro en la que viaja, solicita paradas, avisa que espera en un paradero, sincroniza sus favoritos y gestiona su perfil. |
| Conductor | Opera una micro. Consulta sus turnos, inicia y cierra el servicio, comparte su ubicación, atiende solicitudes de parada y registra el estado del vehículo. |
| Administrador | Gestiona la red de transporte, la flota, los usuarios y los turnos, monitorea la operación y publica comunicados. |

## Parte 1: Requerimientos funcionales

Cada requerimiento se presenta como una tarjeta con su identificador, usuario, descripción y validaciones. El identificador indica el módulo: ACC acceso y cuenta, RED red de transporte, VIA viaje, VEH conductor y vehículos, ADM administración y NTF notificaciones.

### ACC: Acceso y cuenta

#### ACC-001 Registrar pasajero

Usuario: Visitante. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir crear una cuenta de pasajero ingresando los siguientes campos:

- Nombre.
- Correo electrónico.
- Contraseña y su confirmación.

Al registrarse, el usuario queda con la sesión iniciada. Las cuentas de conductor y administrador no se crean aquí (ver ADM-003).

Validación:

- El nombre debe tener entre 2 y 80 caracteres; si no cumple, mostrar: "Escribe un nombre de 2 a 80 caracteres."
- El correo debe tener un formato válido; si no cumple, mostrar: "Escribe un correo válido."
- El correo debe ser único, sin distinguir mayúsculas; si ya existe, mostrar: "Este correo ya tiene una cuenta. Ingresa con el método que usaste para crearla."
- La contraseña debe tener entre 8 y 64 caracteres y coincidir con su confirmación; si no coinciden, mostrar: "Las contraseñas deben coincidir."

#### ACC-002 Iniciar y cerrar sesión

Usuario: Pasajero, Conductor, Administrador. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir iniciar sesión de tres formas:

- Correo electrónico y contraseña.
- Cuenta de Google.
- Número de teléfono y un código recibido por SMS.

Según el rol de la cuenta, la aplicación muestra solo las opciones de ese rol. La sesión del pasajero y del conductor dura 30 días y la del administrador, una hora. El usuario puede cerrar sesión en cualquier momento.

Validación:

- Si las credenciales son incorrectas o la cuenta está desactivada, mostrar: "Correo o contraseña incorrectos." El mensaje es el mismo en ambos casos.
- Si el teléfono no es válido, mostrar: "Escribe un teléfono válido. Puedes pegar el número completo con su prefijo."
- Si el código SMS es incorrecto o venció, mostrar: "El código es incorrecto o venció. Revísalo o solicita uno nuevo."
- Si se piden demasiados códigos, mostrar: "Has solicitado demasiados códigos. Espera antes de volver a intentarlo."
- Al vencer la sesión, volver al ingreso y mostrar: "Tu sesión se cerró por inactividad".

#### ACC-003 Gestionar perfil y cuenta

Usuario: Pasajero, Conductor, Administrador. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir al usuario ver y editar su nombre, foto, correo, teléfono y contraseña. Desde el perfil también puede:

- Consultar y borrar su historial de viajes (pasajero).
- Descargar una copia de sus datos.
- Eliminar su cuenta.
- Consultar la ayuda y enviar un reporte de problema a la administración.

Validación:

- El usuario debe haber iniciado sesión para acceder a esta funcionalidad.
- La foto debe ser JPEG o PNG de hasta 512 KB; si no cumple, mostrar: "Elige una imagen JPEG o PNG válida." o "La foto no puede superar 512 KB."
- Para cambiar la contraseña se pide la actual; si no es correcta, mostrar: "La contraseña no es correcta."
- Cambiar el correo requiere un código enviado al correo nuevo.
- No se puede quitar el último método de acceso; si se intenta, mostrar: "Conserva al menos un método de acceso."
- Borrar el historial y eliminar la cuenta piden confirmación antes de aplicarse.

#### ACC-004 Configurar preferencias

Usuario: Visitante, Pasajero, Conductor, Administrador. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir elegir:

- Tema claro, oscuro o el del teléfono.
- Idioma español o inglés.
- Tamaño del texto (normal, grande o muy grande).
- Reducir movimiento y alto contraste.
- Opciones del mapa: destacar favoritos y mostrar solo micros eléctricas.

Las preferencias se conservan al cerrar la aplicación. Con sesión iniciada se guardan en la cuenta.

Validación:

- El idioma solo puede ser español o inglés; si no, mostrar: "Elige español o inglés."
- Cada cambio se aplica de inmediato, con una vista previa del tamaño de texto.

### RED: Red de transporte

#### RED-001 Consultar líneas y recorridos

Usuario: Visitante, Pasajero. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe mostrar las líneas de micro de Antofagasta con su número, nombre, color y estado (activa, temporal o inactiva). Al elegir una línea muestra:

- Sus recorridos de ida y vuelta.
- La lista ordenada de paraderos de cada recorrido.
- El trazado del recorrido en el mapa.

El usuario puede buscar por número o destino y filtrar por estado.

Validación:

- No requiere iniciar sesión.
- El trazado debe seguir las calles con una desviación máxima de 5 m respecto del recorrido oficial, y cada paradero debe quedar a 40 m o menos de su recorrido.
- Si la búsqueda no arroja resultados, mostrar: "Sin líneas para esta selección".

#### RED-002 Ver micros en el mapa

Usuario: Visitante, Pasajero. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe mostrar en un mapa las micros en circulación, actualizadas cada 5 segundos. Además debe permitir:

- Tocar una micro para ver su línea, dirección, señal y próximo paradero.
- Tocar un paradero para ver las próximas micros.
- Filtrar por línea y buscar un paradero.
- Centrar el mapa en la ubicación del usuario.

Validación:

- Si una micro no envía posición reciente, marcarla "Sin señal" e indicar hace cuántos minutos.
- Si no hay permiso de ubicación, mostrar: "No tenemos permiso para usar tu ubicación. Actívalo en los ajustes del dispositivo."
- Si el GPS está apagado, mostrar: "No pudimos obtener tu ubicación. Revisa que el GPS esté activo e inténtalo de nuevo."
- Si el usuario está fuera de la ciudad, centrar igual y mostrar: "Estás fuera de Antofagasta: aquí no hay micros de esta red."
- Si no hay micros, mostrar: "No hay micros en circulación."

#### RED-003 Guardar favoritos

Usuario: Visitante, Pasajero. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir guardar líneas y recorridos como favoritos y verlos en la pestaña Favoritos. Sin cuenta se guardan en el teléfono; al iniciar sesión se suben a la cuenta sin duplicarse.

Validación:

- Si la sincronización falla, mostrar: "No se completó la sincronización. Conservamos los favoritos en este dispositivo; puedes reintentar sin duplicarlos."

### VIA: Viaje y solicitud de parada

#### VIA-001 Vincularse a una micro

Usuario: Pasajero. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir al pasajero vincularse a la micro en la que viaja de una de estas formas:

- Escribiendo el código visible en el bus.
- Escaneando el código QR del bus.
- Eligiendo una micro que esté a 50 m o menos.

El vínculo dura hasta que el pasajero se desvincula o el servicio termina.

Validación:

- El usuario debe haber iniciado sesión como pasajero.
- Solo puede tener un vínculo activo; si intenta otro, mostrar: "Ya estás vinculado a otro vehículo."
- Si el QR no es de VoyBus, mostrar: "Ese QR no es de un bus de VoyBus. Prueba con otro o escribe el código."
- Si no se puede usar la cámara, mostrar: "No pudimos usar la cámara. Escribe el código del vehículo."
- Si la ubicación no es precisa, mostrar: "Necesitamos una ubicación con precisión de hasta 50 m. Inténtalo de nuevo o usa el código."
- No puede desvincularse con una solicitud activa; si lo intenta, mostrar: "Tienes una solicitud activa. Cancélala si está pendiente o espera a que el conductor la atienda."

#### VIA-002 Solicitar parada

Usuario: Pasajero. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir al pasajero vinculado elegir un paradero por el que la micro aún no pasa y enviar una solicitud de parada. Para ello, el sistema debe:

- Mostrar los paraderos restantes del recorrido y marcar los que ya pasaron.
- Entregar un comprobante con número, paradero y estado (Pendiente, Reconocida, Atendida o Cancelada) que se actualiza solo.
- Permitir cancelar la solicitud mientras esté pendiente.
- Guardar el viaje en el historial del pasajero.

Validación:

- Solo puede haber una solicitud activa por viaje; si ya existe, mostrar: "Tienes una solicitud activa."
- Si la conexión falla al enviar, el reintento no duplica la solicitud y se muestra: "Hay un envío sin confirmar. Al reintentar se conserva el mismo destino y no se duplica la solicitud."
- Si la solicitud ya no está pendiente, mostrar: "La solicitud cambió de estado. Solo puedes cancelar una solicitud pendiente."
- Si el servicio terminó, mostrar: "Puedes consultar tu comprobante. No se pueden enviar nuevas solicitudes a este servicio."

### VEH: Conductor, turnos y vehículos

#### VEH-001 Consultar turnos e iniciar el servicio

Usuario: Conductor. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe mostrar al conductor sus turnos del día y los próximos, con línea, recorrido, vehículo y horario. Desde un turno vigente inicia el servicio; también puede iniciar sin turno eligiendo vehículo y recorrido. Durante el servicio avanza los paraderos y al terminar lo cierra.

Validación:

- Si no tiene turnos, mostrar: "Sin turnos asignados".
- Si el turno ya terminó, mostrar: "Este turno ya terminó."
- Solo puede tener un servicio activo; si intenta otro, mostrar: "Ya tienes un servicio activo."
- Un vehículo fuera de servicio no puede iniciar; mostrar: "El vehículo está fuera de servicio."
- El avance no puede retroceder; mostrar: "El servicio no puede retroceder."

#### VEH-002 Atender solicitudes de parada

Usuario: Conductor. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe mostrar al conductor la bandeja de su servicio, actualizada cada 5 segundos, con:

- Las solicitudes agrupadas por paradero, en el orden del recorrido.
- Los pasajeros que avisan que esperan en un paradero próximo.

El conductor marca cada solicitud como Reconocida y luego Atendida. El pasajero ve el cambio en su comprobante.

Validación:

- Solo se muestran las solicitudes del servicio propio.
- Si no tiene servicio, mostrar: "Tu cuenta no tiene un servicio activo. No se mostrarán solicitudes de otros vehículos."
- Si no hay solicitudes, mostrar: "Aún no hay solicitudes".

#### VEH-003 Compartir ubicación del vehículo

Usuario: Conductor. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir al conductor compartir su ubicación durante el servicio. La aplicación envía la posición cada 5 segundos y los pasajeros ven la micro moverse en el mapa. Al cerrar el servicio deja de compartirla.

Validación:

- Solo con un servicio activo; si no, mostrar: "No tienes un servicio activo."
- Si la precisión es peor que 100 m, no publicar y mostrar: "La precisión del GPS es insuficiente para publicar la posición."
- Como máximo una posición cada 2 segundos; si se excede, mostrar: "Envía la posición como máximo cada 2 segundos."

#### VEH-004 Registrar estado del vehículo

Usuario: Conductor. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir al conductor marcar su vehículo como Operativo, Con falla o Fuera de servicio. Al reportar una falla o dejarlo fuera de servicio indica el tipo y la gravedad, y se crea una incidencia que ve la administración. El conductor consulta sus incidencias de los últimos 7 días.

Validación:

- Solo el conductor del servicio activo puede cambiar el estado.
- Si faltan el tipo o la gravedad, mostrar: "Revisa los campos indicados."
- Dejar el vehículo fuera de servicio pide confirmación: "El vehículo quedará fuera de servicio y el administrador recibirá la incidencia. No podrás usarlo en otro servicio hasta que se resuelva."

### ADM: Administración y operación

#### ADM-001 Administrar la red

Usuario: Administrador. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir crear, editar y desactivar líneas, recorridos y paraderos, y ordenar los paraderos de cada recorrido. También debe permitir cambiar el estado de una línea (activa, temporal o inactiva) indicando el motivo; los pasajeros ven el cambio de inmediato.

Validación:

- Si un código ya existe, mostrar: "Ese valor ya está registrado."
- Lo que tiene viajes registrados no se borra: se desactiva para conservar el historial.
- Cada cambio pide confirmación y se puede deshacer.

#### ADM-002 Administrar vehículos

Usuario: Administrador. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir registrar, editar y desactivar vehículos con su patente, código de vinculación y estado operativo, y ver el código QR de cada vehículo para imprimirlo.

Validación:

- La patente y el código deben ser únicos; si se repiten, mostrar: "Ese valor ya está registrado."
- Cada cambio pide confirmación y se puede deshacer.

#### ADM-003 Administrar usuarios y conductores

Usuario: Administrador. Iteración: Entrega 2. Estado: Completo.

Descripción:

El sistema debe permitir buscar usuarios, crear conductores, cambiar el rol de una cuenta y activarla o desactivarla. Cada cambio guarda quién lo hizo y cuándo.

Validación:

- Si el correo ya existe, mostrar: "Este correo ya tiene una cuenta."
- No se puede dejar el sistema sin administradores activos.
- Cada cambio pide confirmación y se puede deshacer.

#### ADM-004 Asignar turnos

Usuario: Administrador. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir asignar turnos por día indicando conductor, vehículo, recorrido, hora de inicio y hora de término, y editar o cancelar los turnos programados.

Validación:

- Un turno dura como máximo 12 horas; si no cumple, mostrar: "Un turno dura como máximo 12 horas."
- Si el conductor o el vehículo ya tienen un turno en ese horario, mostrar: "El conductor o el vehículo ya tiene un turno en ese horario."
- No se asignan turnos a un vehículo fuera de servicio: "El vehículo está fuera de servicio."
- Solo se editan turnos programados; si no, mostrar: "Solo se puede modificar un turno programado."

#### ADM-005 Monitorear la operación

Usuario: Administrador. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe mostrar un panel en vivo, actualizado cada 10 segundos, con:

- Servicios activos y vehículos operativos, con falla o fuera de servicio.
- Incidencias abiertas y solicitudes activas.
- Turnos atrasados (más de 15 minutos sin iniciar).
- Reportes enviados por los usuarios.

Desde el panel el administrador resuelve las incidencias; al resolverlas, el vehículo vuelve a estar operativo.

Validación:

- Solo los administradores acceden a esta funcionalidad.

#### ADM-006 Publicar comunicados

Usuario: Administrador. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir publicar comunicados con título, mensaje, audiencia (pasajeros, conductores o todos), línea opcional y período de vigencia, y desactivarlos cuando ya no apliquen.

Validación:

- Si faltan datos o superan el largo permitido, mostrar: "Revisa los campos indicados."
- Si la línea no existe, mostrar: "Esta línea no está disponible."

### NTF: Notificaciones y avisos

#### NTF-001 Avisar que espera en el paradero

Usuario: Pasajero. Iteración: Entrega 3. Estado: Completo.

Descripción:

El sistema debe permitir a un pasajero que está en un paradero (a 50 m o menos) avisar que espera una línea o cualquier micro. El aviso llega a la bandeja de los conductores que aún no pasan por ese paradero y vence a los 20 minutos. El pasajero puede cancelarlo antes.

Validación:

- Solo puede tener un aviso activo; si intenta otro, mostrar: "Ya tienes un aviso activo. Cancélalo antes de avisar en otro paradero o para otra línea."
- Si ya está vinculado a una micro, mostrar: "Ya estás vinculado a una micro. Cierra tu viaje antes de enviar un aviso."
- Si la ubicación no es precisa, mostrar: "Necesitamos una ubicación con precisión de hasta 50 m. Inténtalo de nuevo al aire libre."

#### NTF-002 Recibir avisos y comunicados

Usuario: Visitante, Pasajero, Conductor. Iteración: Entrega 3. Estado: Parcial.

Descripción:

El sistema debe mostrar los comunicados vigentes para el rol y la línea del usuario. Además debe permitir activar por separado dos avisos en el teléfono, mientras la aplicación esté abierta:

- Cambios de estado de las líneas favoritas.
- Cambios de estado de las solicitudes propias.

Validación:

- Cada aviso se activa o desactiva por separado y se respeta si el usuario niega el permiso de notificaciones.
- Pendiente: comprobar en un teléfono que el aviso llega.

## Parte 2: Requerimientos no funcionales

### NF01: Requerimientos de interfaz

Estado: Completo.

- La aplicación debe minimizar el cambio de pantallas: cuatro pestañas (Mapa, Líneas, Favoritos y Mi viaje) más el perfil.
- Las operaciones que crean, cambian, desactivan o eliminan datos deben pedir confirmación y, cuando sea posible, ofrecer Deshacer.
- Los colores de la interfaz son los de la paleta Costa (tema claro) y Pulso (tema oscuro) de la Tabla 2, con variantes de alto contraste. Los mensajes de error usan el color de error de cada tema.
- El logo oficial es la «Micro eléctrica».

Tabla 2. Paleta de colores

| Uso | Costa (claro) | Pulso (oscuro) |
| --- | --- | --- |
| Fondo | #FFFEFA | #0D191F |
| Texto | #122B38 | #F2F5EF |
| Acción | #123FC4 | #C8F477 |
| Señal | #FFD45E | #C8F477 |
| Superficie | #EDF3EC | #21323C |
| Error | #9B2C2C | #F2A0A0 |
| Activo | #135C3F | #A6E8C7 |
| Temporal | #664703 | #F0C58A |

### NF02: Requerimientos de seguridad

Estado: Completo.

- El acceso debe ser por roles: según la cuenta se reconoce el rol y solo se muestran sus opciones. El servidor valida el rol y la propiedad de los datos en cada operación.
- Las contraseñas se guardan cifradas de forma irreversible y ninguna respuesta incluye contraseñas ni secretos.
- Fuera de desarrollo, el sistema solo acepta conexiones seguras (HTTPS).

### NF03: Usabilidad y accesibilidad

Estado: Parcial.

- La aplicación debe admitir texto ampliado hasta 150 %, etiquetas para lectores de pantalla, foco visible y botones de al menos 48 puntos.
- El contraste debe ser de al menos 4,5:1 en texto normal y 3:1 en texto grande y controles, en ambos temas.
- Debe respetar la preferencia de movimiento reducido del teléfono.
- Pendiente: recorrer la aplicación con VoiceOver y TalkBack en un teléfono.

### NF04: Mantenibilidad

Estado: Completo.

- El sistema debe separar pantallas, rutas, servicios y datos, con nombres descriptivos en español o inglés de forma consistente.
- Cada requerimiento debe poder ubicarse en el código y en sus pruebas mediante su identificador.

### NF05: Facilidades para la instalación

Estado: Completo.

- El repositorio debe incluir un README que indique cómo instalar, configurar y ejecutar el sistema, con datos de ejemplo y cuentas de prueba de los tres roles, sin credenciales reales.

### NF06: Confiabilidad

Estado: Completo.

- Reiniciar el servidor no debe perder datos confirmados.
- Reintentar una operación no debe duplicarla: un vínculo, una solicitud y un aviso activos como máximo por pasajero, y un servicio activo por vehículo y por conductor.
- Si una petición no responde en 10 segundos, la aplicación debe mostrar un error recuperable sin dar por hecha la operación.

### NF07: Rendimiento

Estado: Completo.

- Con 20 usuarios simultáneos, el 95 % de las consultas de la red y de las operaciones de solicitudes debe responder en 2 segundos o menos.
- Una solicitud de parada debe aparecer en la bandeja del conductor en 7 segundos o menos.

## Anexo A: Estado por módulo

| Módulo | Requerimientos | Completos | Pendiente |
| --- | --- | --- | --- |
| ACC Acceso y cuenta | 4 | 4 de 4 | Sin pendientes |
| RED Red de transporte | 3 | 3 de 3 | Sin pendientes |
| VIA Viaje y solicitud de parada | 2 | 2 de 2 | Sin pendientes |
| VEH Conductor, turnos y vehículos | 4 | 4 de 4 | Sin pendientes |
| ADM Administración y operación | 6 | 6 de 6 | Sin pendientes |
| NTF Notificaciones y avisos | 2 | 1 de 2 | NTF-002: comprobar en un teléfono que el aviso llega. |

## Anexo B: Equivalencia con la ERS 3.2

La versión 4.0 une requerimientos que describían partes de una misma tarea. Ninguna funcionalidad se quita. Las pruebas del repositorio conservan los identificadores de la ERS 3.2; esta tabla permite seguirlos.

| Requerimiento 4.0 | Reemplaza a (ERS 3.2) |
| --- | --- |
| ACC-001 Registrar pasajero | RF01, RF21 |
| ACC-002 Iniciar y cerrar sesión | RF02, RF03, RF19, RF20, RF22 |
| ACC-003 Gestionar perfil y cuenta | RF28, RF29, RF31, RF32 |
| ACC-004 Configurar preferencias | RF30, RF33, RF34 |
| RED-001 Consultar líneas y recorridos | RF04, RF05, RF06, RF24 |
| RED-002 Ver micros en el mapa | RF07, RF23, RF25, RF26 |
| RED-003 Guardar favoritos | RF27 |
| VIA-001 Vincularse a una micro | RF08, RF12, RF38, RF43 |
| VIA-002 Solicitar parada | RF09, RF10, RF11 |
| VEH-001 Consultar turnos e iniciar el servicio | RF13, RF40 |
| VEH-002 Atender solicitudes de parada | RF14, RF15 |
| VEH-003 Compartir ubicación del vehículo | RF42 |
| VEH-004 Registrar estado del vehículo | RF41 |
| ADM-001 Administrar la red | RF16, RF36 |
| ADM-002 Administrar vehículos | RF17 |
| ADM-003 Administrar usuarios y conductores | RF18 |
| ADM-004 Asignar turnos | RF40 |
| ADM-005 Monitorear la operación | RF44 |
| ADM-006 Publicar comunicados | RF45 |
| NTF-001 Avisar que espera en el paradero | RF39 |
| NTF-002 Recibir avisos y comunicados | RF37, RF45 |
| NF01 Requerimientos de interfaz | RNF08 (confirmaciones), paleta y logo |
| NF02 Requerimientos de seguridad | RNF01, RNF02 |
| NF03 Usabilidad y accesibilidad | RNF05, RF35 |
| NF04 Mantenibilidad | RNF08 |
| NF05 Facilidades para la instalación | RNF07 |
| NF06 Confiabilidad | RNF04, RNF06 |
| NF07 Rendimiento | RNF03 |

RNF09 (fidelidad de los trazados) pasa a ser una validación de RED-001.

## Anexo C: Historial de versiones

| Versión | Fecha | Cambios |
| --- | --- | --- |
| 1.0 | 11-11-2026 | Línea base de la Entrega 2: 18 RF y 8 RNF. |
| 3.0 | 28-11-2026 | Cuenta, mapa en vivo, favoritos, perfil y preferencias (RF19 a RF37). |
| 3.1 | 28-11-2026 | Viaje por cercanía y aviso de espera (RF38, RF39). |
| 3.2 | 09-12-2026 | Turnos, estado del vehículo, GPS del conductor, QR, monitoreo y comunicados (RF40 a RF45). |
| 4.0 | 13-12-2026 | Requerimientos consolidados en tarjetas: 45 RF pasan a 21 y 9 RNF pasan a 7, sin perder alcance. Se quitan los detalles técnicos. |

El cliente aún no ha aprobado por correo los cambios de la Entrega 3 ni la paleta. El borrador del correo está en el repositorio.
