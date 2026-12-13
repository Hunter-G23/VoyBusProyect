# Tablero de VoyBus al cierre de la entrega 3

Estado exportado al 9 de diciembre de 2026. **Este archivo, [tablero.png](tablero.png) y [tablero.csv](tablero.csv) son el estado exportado del tablero.** En el repositorio no hay evidencia de un tablero en línea (GitHub Projects, Trello u otro). La herramienta en línea está por configurar. Al configurarla, importar tablero.csv y reemplazar esta nota por el enlace.

![Tablero al cierre](tablero.png)

## Criterios

- Columnas: Hecho (con commit en `codex/rediseno-movilidad`), En curso (cambios en el árbol de trabajo sin commit, o documentos de esta entrega) y Pendiente (sin trabajo iniciado o que requiere dispositivo, credenciales o personas).
- Responsable: autor de los commits de la tarea. Juan corresponde a SinLeekeUCN y SinLeekeUcn, y Benjamin a Hunter-G23. «Equipo» indica que git todavía no muestra autor. El equipo debe asignar las tareas En curso y Pendiente.
- Etiquetas: módulo de la rúbrica (ACC, RED, VIA, VEH, ADM, NTF) y tipo de trabajo (api, app, prueba, docs, gestión).
- Requisito: ID de la ERS 3.2 que la tarea implementa o verifica.

## Importar en GitHub Projects

tablero.csv tiene las columnas `Title,Status,Assignee,Labels,Requirement`. Status usa los valores por defecto de GitHub Projects (Todo, In Progress y Done). Assignee usa el usuario de GitHub y queda vacío cuando el responsable es «Equipo». Antes de importar, crear en el proyecto los campos de texto Labels y Requirement, o convertir Labels en etiquetas del repositorio.

## Resumen

| Columna | Tareas | Juan | Benjamin | Equipo |
| --- | --- | --- | --- | --- |
| Hecho | 22 | 21 | 1 | 0 |
| En curso | 8 | 0 | 0 | 8 |
| Pendiente | 13 | 0 | 0 | 13 |

## Tareas

### Hecho

| Tarea | Requisitos | Responsable | Etiquetas | Fecha o estado |
| --- | --- | --- | --- | --- |
| Repositorio inicial y README | Entrega 1 | Benjamin | docs | 25-09 a 04-10 |
| ERS 1.0 y flujo base de pasajero y conductor | RF01, RF02, RF04, RF05, RF06, RF08, RF09, RF10, RF14 | Juan | ACC, RED, VIA, VEH, api, app | 11-11 |
| Paleta 1.0, planificación y presentación E2 | Paleta | Juan | docs | 17-11 |
| Cargar datos GTFS de Antofagasta | RF04, RF05, RF06, RF24 | Juan | RED, api | 17-11 |
| Mapa con vehículos y GPS simulado | RF07, RF23, RF25 | Juan | RED, api, app | 17-11 a 25-11 |
| Trazados fieles con Douglas-Peucker 5 m | RF24, RNF09 | Juan | RED, api, prueba | 25-11 |
| Favoritos del visitante y del pasajero | RF27 | Juan | ACC, app | 17-11 a 24-11 |
| Perfil por subpantallas, tema e idioma | RF28, RF33, RF34 | Juan | ACC, app | 24-11 a 28-11 |
| Cierre de sesión con revocación | RF03 | Juan | ACC, api | 17-11 |
| Ingreso con Google y teléfono; sesiones por rol | RF19, RF20, RF21, RF22 | Juan | ACC, api, app | 28-11 |
| Cuenta y acceso, privacidad, ayuda y reportes | RF29, RF31, RF32 | Juan | ACC, api, app | 28-11 |
| Mapa y accesibilidad en ajustes | RF30 | Juan | ACC, app | 28-11 |
| Cancelar solicitud y bajarse | RF11, RF12 | Juan | VIA, api, app | 28-11 |
| Servicio del conductor y atención de solicitudes | RF13, RF15 | Juan | VEH, api, app | 28-11 |
| Vínculo por cercanía y aviso de espera | RF38, RF39 | Juan | VIA, NTF, api, app | 28-11 |
| Administración de red, vehículos y usuarios | RF16, RF17, RF18 | Juan | ADM, VEH, api, app | 28-11 |
| Estado de líneas con auditoría | RF36 | Juan | ADM, api, app | 24-11 |
| Confirmaciones y Deshacer | RN16 | Juan | app | 28-11 |
| Idempotencia de operaciones POST | RN17, RNF04, RNF06 | Juan | VIA, api | 28-11 |
| scrypt y prueba de carga | RNF01, RNF03 | Juan | api, prueba | 28-11 |
| README reproducible | RNF07 | Juan | docs | 28-11 |
| ERS 3.0 y 3.1 | RF01-RF39 | Juan | docs | 28-11 |

### En curso

| Tarea | Requisitos | Responsable | Etiquetas | Fecha o estado |
| --- | --- | --- | --- | --- |
| Turnos: asignar, consultar e iniciar | RF40 | Equipo | VEH, api, app | sin commit |
| Estado del vehículo e incidencias | RF41 | Equipo | VEH, api, app | sin commit |
| GPS del conductor en servicio | RF42 | Equipo | VEH, api, app | sin commit |
| Vincular por QR | RF43 | Equipo | VIA, app | sin commit |
| Monitoreo operativo del administrador | RF44 | Equipo | ADM, api, app | sin commit |
| Comunicados a pasajeros y conductores | RF45 | Equipo | NTF, api, app | sin commit |
| Documentos de cierre E3 | RF01-RF45, RNF01-RNF09 | Equipo | docs | 09-12 |
| P20 Carga del mapa en Expo Go | RF23 | Equipo | RED, app | cambios sin commit |

### Pendiente

| Tarea | Requisitos | Responsable | Etiquetas | Fecha o estado |
| --- | --- | --- | --- | --- |
| P01 Probar mapa, ubicación, cercanía y aviso en iPhone | RF26, RF38, RF39 | Equipo | RED, VIA, prueba | sin fecha |
| P18 Lector de pantalla y texto al 150 % en teléfono | RF35, RNF05 | Equipo | ACC, prueba | sin fecha |
| Probar avisos locales en teléfono | RF37 | Equipo | NTF, prueba | sin fecha |
| Probar GPS del conductor y escaneo QR en teléfono | RF42, RF43 | Equipo | VEH, VIA, prueba | sin fecha |
| P02 Revisar en terreno 16 tramos GTFS | RF24 | Equipo | RED, prueba | sin fecha |
| Medir solicitudes y propagación a la bandeja | RNF03 | Equipo | VIA, prueba | sin fecha |
| Verificar HTTPS y secretos en un despliegue | RNF02 | Equipo | ACC, prueba | sin fecha |
| Probar Google, Twilio y Resend con credenciales reales | RF19, RF20, RF29 | Equipo | ACC, prueba | sin fecha |
| P21-P23 Logo de Google, animaciones de Ayuda y doble verificación | RF19, RF32, RN16 | Equipo | ACC, app | sin fecha |
| P03 Unir a main y fijar commit de entrega | RNF07 | Equipo | gestión | sin fecha |
| Enviar correo al cliente y registrar respuesta | Alcance y paleta | Equipo | gestión | sin fecha |
| Configurar tablero en línea | Gestión | Equipo | gestión | sin fecha |
| Grabar video y publicar enlace | Video | Equipo | gestión | sin fecha |
