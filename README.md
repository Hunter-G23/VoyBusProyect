# VoyBus

Aplicación móvil para el transporte público de Antofagasta. Permite consultar líneas, recorridos y paraderos, ver las micros en el mapa y solicitar la parada desde el teléfono. Los conductores reciben esas solicitudes durante el servicio y la administración gestiona la red, la flota y los turnos.

Proyecto del curso Desarrollo de Soluciones Móviles, Universidad Católica del Norte. Versión actual: Hito 3 (Entrega 3).

| Mapa del pasajero | Servicio del conductor | Monitoreo |
| --- | --- | --- |
| ![Mapa con micros y paraderos](docs/entrega3/capturas/01-pasajero-mapa.png) | ![Servicio activo del conductor](docs/entrega3/capturas/05-conductor-servicio.png) | ![Monitoreo de la operación](docs/entrega3/capturas/09-admin-monitoreo.png) |

## Funciones

| Rol | Funciones principales |
| --- | --- |
| Visitante | Consulta de líneas, recorridos, paraderos y micros en el mapa. Favoritos guardados en el dispositivo. |
| Pasajero | Vínculo a la micro por código, cercanía o QR, solicitud de parada con comprobante, aviso de espera en paradero, favoritos sincronizados y perfil. |
| Conductor | Turnos, inicio y cierre del servicio, envío de ubicación, bandeja de solicitudes, estado del vehículo e incidencias. |
| Administrador | Gestión de líneas, red, flota, usuarios y turnos, monitoreo de la operación y comunicados. |

## Tecnologías

- **Aplicación:** React Native con Expo SDK 58, TypeScript y MapLibre.
- **API:** Node.js 24, Express 5 y SQLite.
- **Pruebas:** `node:test` para la API y Playwright para la interfaz.
- **Datos:** red de transporte de Antofagasta en formato GTFS.

## Instalación

Requisitos: Node.js 24 o superior y npm. Para usar la aplicación en un teléfono se necesita Expo Go compatible con el SDK 58.

Desde la raíz del repositorio, en PowerShell:

```powershell
npm ci
npm --prefix backend ci
npm --prefix front ci
Copy-Item backend/.env.example backend/.env
npm --prefix backend run migrate
npm --prefix backend run seed
```

`migrate` crea el esquema de la base de datos y `seed` carga la red y las cuentas de demostración. El seed está bloqueado en producción.

## Ejecución

Iniciar la API y la aplicación en terminales separadas:

```powershell
npm run dev:api
npm run dev:app
```

Para usar un teléfono físico, este y el PC deben estar en la misma red local. Se debe crear `front/.env` con la IP del PC y reiniciar Expo:

```dotenv
EXPO_PUBLIC_API_URL=http://<IP-LAN>:3000/api
```

El puerto 3000 debe estar permitido en el firewall. El ingreso con Google en el teléfono requiere una development build, descrita en [LOGIN](docs/LOGIN.md).

## Configuración

Variables de `backend/.env`:

| Variable | Descripción |
| --- | --- |
| `PORT`, `HOST` | Puerto y dirección de escucha. Por defecto, `3000` y `0.0.0.0`. |
| `DB_PATH` | Ruta de la base SQLite, absoluta o relativa a `backend`. |
| `JWT_SECRET` | Clave de firma de sesiones. Obligatoria en producción, con al menos 32 caracteres. En desarrollo se genera una clave local si se omite. |
| `WEB_ORIGINS` | Orígenes web permitidos, separados por comas. |
| `NODE_ENV` | Entorno de ejecución. Con `production`, la API solo acepta HTTPS a través de un proxy TLS que envíe `X-Forwarded-Proto`. |
| `REQUIRE_HTTPS` | Con `false`, desactiva la exigencia de HTTPS en producción. Solo para pruebas locales. |
| `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID` | Identificadores OAuth de Google por plataforma. El identificador web también se necesita en móvil. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Credenciales de Twilio Verify para el ingreso por SMS. |
| `RESEND_API_KEY`, `MAIL_FROM` | Clave de Resend y remitente para verificar cambios de correo. |
| `SIMULAR_GPS` | Con `true`, genera posiciones simuladas cada cinco segundos. |

Sin las credenciales de Twilio o Resend, en desarrollo los códigos se muestran en la consola de la API. En producción, la función correspondiente queda deshabilitada. Las credenciales no deben subirse al repositorio.

## Cuentas de demostración

Todas usan la contraseña `VoyBusDemo2026!` y existen solo para desarrollo.

| Rol | Correo |
| --- | --- |
| Pasajero | `pasajero@example.test`, `pasajera@example.test` |
| Conductor | `conductor@example.test`, `conductor2@example.test`, `sinservicio@example.test` |
| Administrador | `admin@example.test` |
| Pasajero inactivo | `inactivo@example.test` |

El seed también crea turnos, una incidencia abierta en BUS002 y dos comunicados. Las fechas se calculan al ejecutarlo, por lo que conviene repetirlo antes de una demostración.

### Recorrido sugerido

1. **Conductor** (`conductor@example.test`): en Mis turnos, iniciar el turno y mostrar el QR del vehículo.
2. **Pasajero** (`pasajero@example.test`): en Mi viaje, escanear el QR o escribir el código `BUS001`, elegir un destino y enviar la solicitud.
3. **Conductor**: revisar la solicitud en la bandeja y marcarla como reconocida y atendida.
4. **Administrador** (`admin@example.test`): revisar el servicio y las incidencias en Monitoreo.

## Pruebas

| Comando | Alcance |
| --- | --- |
| `npm test` | Pruebas de la API. |
| `npm run typecheck` | Verificación de tipos de la aplicación. |
| `npm run test:e2e` | Pruebas de interfaz en tamaño móvil y escritorio. Para usar el Chrome instalado, definir antes `$env:PLAYWRIGHT_CHANNEL='chrome'`. |
| `npm run carga` | Prueba de carga sobre una base temporal. Resultados en el [informe RNF03](docs/entrega3/RNF03-carga.md). |

## Estado y limitaciones

La ERS 4.0 define 21 requerimientos funcionales y 7 no funcionales. Están completos 20 y 6, respectivamente. Queda pendiente verificar en un teléfono:

- La entrega de los avisos locales (módulo de notificaciones).
- El recorrido de la aplicación con VoiceOver y TalkBack (usabilidad y accesibilidad).

Los vehículos de demostración usan posiciones simuladas. La aplicación no está conectada al GPS de la flota real.

## Estructura del repositorio

| Carpeta | Contenido |
| --- | --- |
| `backend/` | API, base de datos y pruebas de la API. |
| `front/` | Aplicación Expo. |
| `e2e/` | Pruebas de interfaz. |
| `scripts/` | Prueba de carga y utilidades. |
| `docs/` | Documentación técnica y entregas. |

## Documentación

- [Especificación de requerimientos, ERS 4.0](docs/entrega3/ERS_VoyBus_v4.0.docx)
- [Presentación de la Entrega 3](docs/entrega3/Presentacion_Entrega3_VoyBus.pptx)
- [Matriz de trazabilidad](docs/entrega3/matriz-trazabilidad.xlsx)
- [Modelo relacional](docs/entrega3/modelo-relacional.md)
- [Planificación y carta Gantt](docs/entrega3/PLANIFICACION_CIERRE.md)
- [Documento técnico (TRD)](docs/TRD.md)
- [Flujo de la aplicación](docs/APP-FLOW.md)
- [Configuración de acceso](docs/LOGIN.md)

## Equipo

- Juan Gómez
- Benjamín Gutiérrez

Profesor: José Benítez Rojas. Ayudante: Diego Cortés.
