# Acceso a VoyBus

## Google Cloud

1. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview) en el proyecto de VoyBus. Configura el nombre, correo de soporte y audiencia. Si la app externa está en modo de pruebas, agrega los correos autorizados en **Audience → Test users**.
2. En **Clients → Create client**, crea un OAuth Client ID por plataforma. Copia [`backend/.env.example`](../backend/.env.example) a `backend/.env` y completa las variables de la tabla. La app obtiene los IDs públicos desde `GET /api/auth/proveedores` y el backend verifica el token contra los IDs habilitados.

| Plataforma | Tipo de cliente | Configuración | Variable del backend |
| --- | --- | --- | --- |
| Web | Web application | Registra en **Authorized JavaScript origins** `http://localhost:8081` para desarrollo, `http://localhost:8082` si usas E2E y el origen HTTPS de producción. Google Identity Services entrega la credencial por callback en la página. | `GOOGLE_WEB_CLIENT_ID` |
| iOS | iOS | Usa el bundle ID `cl.ucn.voybus`. | `GOOGLE_IOS_CLIENT_ID` |
| Android | Android | Usa el paquete `cl.ucn.voybus` y el SHA-1 del certificado con que firmas la app. Para una compilación local usa el keystore de debug (`gradlew signingReport` desde `front/android`). Para EAS, consulta las credenciales del build con `npx eas credentials --platform android`. Crea un cliente Android por cada SHA-1 que uses. | `GOOGLE_ANDROID_CLIENT_ID` |

`GOOGLE_WEB_CLIENT_ID` también es necesario en iOS y Android para solicitar el ID token. Agrega los orígenes web a `WEB_ORIGINS` y reinicia el backend. Si la API está en otra dirección, configura `EXPO_PUBLIC_API_URL`. Para probar desde un teléfono físico, usa una dirección de la API accesible desde ese dispositivo. Consulta la [configuración de Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

### Development build

Para iOS, define `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` con el mismo ID que `GOOGLE_IOS_CLIENT_ID`. Usa `front/.env` para compilaciones locales en macOS o las variables de entorno de EAS para compilaciones en la nube. `app.config.js` convierte, por ejemplo, `123-abc.apps.googleusercontent.com` en el esquema `com.googleusercontent.apps.123-abc`. Vuelve a compilar si cambia el ID.

Desde `front`, genera e instala la app de desarrollo en el dispositivo.

- **Android**. Ejecuta `npx eas build --profile development --platform android` o compila localmente con `npx expo run:android`.
- **iPhone**. Necesitas una cuenta Apple Developer de pago. Registra el dispositivo con `npx eas device:create` y ejecuta `npx eas build --profile development --platform ios`. Desde Windows, usa EAS en la nube. [Distribución interna con EAS](https://docs.expo.dev/build/internal-distribution/)

Inicia Metro con `npx expo start --dev-client` y abre la app instalada. Expo Go muestra un aviso al tocar **Continuar con Google**. En web, la disponibilidad de One Tap depende de la sesión y de los ajustes del navegador. [Referencia de One Tap](https://developers.google.com/identity/gsi/web/reference/js-reference#google.accounts.id.prompt)

## Twilio Verify

1. En la consola de Twilio, abre **Verify → Services** y crea un servicio. Configura una longitud de código de 6 dígitos y comprueba que puedes enviar SMS a los países habilitados, incluido Chile (`+56`). Con una cuenta de prueba usa un número de destino verificado.
2. Guarda el **Account SID** (`AC…`) en `TWILIO_ACCOUNT_SID`, el **Auth Token** en `TWILIO_AUTH_TOKEN` y el **Verify Service SID** (`VA…`) en `TWILIO_VERIFY_SERVICE_SID`. Mantén estas credenciales en el backend. [Twilio Verify Services](https://www.twilio.com/docs/verify/api/service)
3. Reinicia el backend y consulta `GET /api/auth/proveedores`. Con las tres variables configuradas, teléfono devuelve `modo: "twilio"`. Si falta alguna, fuera de producción devuelve `modo: "dev"` y el código aparece en la consola del backend. Con `NODE_ENV=production` y configuración incompleta, teléfono devuelve `null`.

El código vence en 10 minutos. La app habilita el reenvío a los 30 segundos. La API aplica límites adicionales por número e IP.
