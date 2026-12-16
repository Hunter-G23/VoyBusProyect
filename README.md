# VoyBus

VoyBus es una aplicación de movilidad para Antofagasta: muestra líneas, recorridos, paraderos y vehículos, y permite gestionar viajes para pasajeros y conductores. Utiliza datos GTFS y vehículos de demostración; las posiciones simuladas no son GPS real.

## Requisitos e instalación

Se requiere Node.js 24, npm y, para el teléfono, Expo Go compatible con el SDK del proyecto. Desde la raíz:

```powershell
npm ci
npm --prefix backend ci
npm --prefix front ci
Copy-Item backend/.env.example backend/.env
npm --prefix backend run migrate
npm --prefix backend run seed
```

La migración crea el esquema y el seed carga datos y cuentas de demostración. El seed está bloqueado en producción; usa una base nueva para una demo limpia.

## Configuración del backend

Edita `backend/.env` antes de iniciar la API:

| Variable | Función |
| --- | --- |
| `PORT`, `HOST` | Puerto y dirección de escucha; por defecto 3000 y `0.0.0.0`. |
| `DB_PATH` | Ruta de la base SQLite, relativa a `backend` o absoluta. |
| `JWT_SECRET` | Clave de firma de sesiones: al menos 32 caracteres en producción. En desarrollo se genera una clave local si se omite. |
| `WEB_ORIGINS` | Orígenes web permitidos, separados por comas. |
| `NODE_ENV` | Entorno; `production` exige configuración de producción y bloquea el seed. |
| `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID` | IDs OAuth públicos de Google por plataforma; el ID web también se necesita en móvil. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Credenciales de Twilio Verify para SMS. Sin las tres, desarrollo muestra el código en consola y producción deshabilita el acceso por teléfono. |
| `RESEND_API_KEY`, `MAIL_FROM` | API de Resend y remitente de dominio verificado para cambios de correo. Sin ambas, desarrollo muestra el código en consola y producción devuelve 503. |
| `SIMULAR_GPS` | `true` activa posiciones ficticias de demostración cada cinco segundos. |

Mantén las credenciales fuera del repositorio. Consulta [LOGIN](docs/LOGIN.md) para configurar los proveedores.

## Ejecutar

En terminales separadas:

```powershell
npm run dev:api
npm run dev:app
```

Para Expo Go, conecta el teléfono y el PC a la misma red local y configura `front/.env` con la IP LAN del PC:

```dotenv
EXPO_PUBLIC_API_URL=http://<IP-LAN>:3000/api
```

Usa `HOST=0.0.0.0` y `PORT=3000` en el backend, permite el puerto en el firewall y abre el QR de Expo Go. Reinicia Expo al cambiar la variable. Para Google en móvil se requiere una development build; sigue [LOGIN](docs/LOGIN.md).

## Cuentas demo

Contraseña: `VoyBusDemo2026!`. Solo para desarrollo.

| Rol | Correo |
| --- | --- |
| Pasajeros | `pasajero@example.test`, `pasajera@example.test` |
| Conductores | `conductor@example.test`, `conductor2@example.test`, `sinservicio@example.test` |
| Administrador | `admin@example.test` |
| Pasajero inactivo | `inactivo@example.test` |

El seed también deja datos para probar la operación (Entrega 3): `conductor@` tiene un turno que se puede iniciar ahora y otro mañana, `conductor2@` uno hoy y `sinservicio@` uno atrasado que aparece como alerta en Monitoreo; BUS002 queda «con falla» con una incidencia abierta; hay dos comunicados vigentes (uno general y otro de la línea 104). Las fechas se calculan al correr el seed, así que vuelve a ejecutarlo antes de una demo.

## Recorrido de prueba por rol

1. **Administrador** (`admin@`): Estado de líneas → Menú de administración. Monitoreo, Turnos (asignar o cancelar), Comunicados, Líneas, Usuarios, Vehículos (con QR para imprimir) y Red.
2. **Conductor** (`conductor@`): Mis turnos → Iniciar este turno. Con el servicio activo: Mostrar QR, Compartir mi ubicación (GPS cada 5 s), bandeja de solicitudes, Estado del vehículo.
3. **Pasajero** (`pasajero@`): Mapa y Líneas sin cuenta; con cuenta, Mi viaje → Escanear QR o escribir el código del bus → destino → comprobante. La solicitud aparece en la bandeja del conductor.

El QR necesita cámara: en Expo Go funciona con el teléfono; en web usa la cámara del PC si existe y, si no, el código manual.

## Pruebas

```powershell
npm test
npm run typecheck
npm --prefix front run build:web
$env:PLAYWRIGHT_CHANNEL='chrome'
npm run test:e2e
npm run carga
```

La carga crea una base temporal y escribe [el informe RNF03](docs/entrega3/RNF03-carga.md). E2E usa Chrome y levanta la API y la web en puertos de prueba.

## Estructura y documentos

- `backend/`: API Express y SQLite; `front/`: aplicación Expo; `e2e/`: pruebas de extremo a extremo; `scripts/`: utilidades.
- [ERS v4.0](docs/entrega3/ERS_VoyBus_v4.0.docx) (vigente; la [v3.2](docs/entrega3/ERS_VoyBus_v3.2.docx) queda como historial), [TRD](docs/TRD.md), [APP-FLOW](docs/APP-FLOW.md) y [LOGIN](docs/LOGIN.md).
- Entrega 3: [presentación](docs/entrega3/Presentacion_Entrega3_VoyBus.pptx), [matriz de trazabilidad](docs/entrega3/matriz-trazabilidad.xlsx), [modelo relacional](docs/entrega3/modelo-relacional.md), [planificación y Gantt](docs/entrega3/PLANIFICACION_CIERRE.md), [tablero](docs/entrega3/TABLERO.md) y [guion del video](docs/entrega3/GUION_VIDEO.md).
