# Acceso a VoyBus

## Google Cloud

1. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview) en el proyecto de VoyBus. Configura el nombre, correo de soporte y audiencia. Si la app externa está en modo de pruebas, agrega los correos autorizados en **Audience → Test users**.
2. En **Clients → Create client**, crea un cliente por plataforma. Copia cada ID en la variable correspondiente de `backend/.env`. Deja vacías las variables de las plataformas que quieras mantener deshabilitadas. La app obtiene los IDs públicos desde `GET /api/auth/proveedores`.

| Plataforma | Tipo de cliente | Configuración |
| --- | --- | --- |
| Web | Web application | Agrega el origen de Expo en **Authorized JavaScript origins** y la URI exacta de retorno en **Authorized redirect URIs**. Por ejemplo, origen `http://localhost:8081` y retorno `http://localhost:8081/`. En el entorno E2E el puerto es `8082`. Para producción, usa el origen HTTPS seguido de una barra final. |
| iOS | iOS | Usa el bundle ID del build. En `front/app.json`, fija `expo.ios.bundleIdentifier` con ese valor y agrega a `expo.scheme` el esquema iOS que muestra Google, junto al esquema existente `voybus`. Por ejemplo, para `123-abc.apps.googleusercontent.com`, la URI es `com.googleusercontent.apps.123-abc:/oauthredirect`. Reconstruye la app al cambiar el esquema. |
| Android | Android | Usa el paquete `cl.ucn.voybus` y la huella SHA‑1 del certificado que firma el build. En **Advanced settings → Custom URI scheme**, habilita el retorno `cl.ucn.voybus:/oauthredirect` mediante el ajuste de esquema personalizado. El build debe registrar el esquema `cl.ucn.voybus`. Si Google no ofrece ese ajuste o rechaza el esquema para tu cliente, deja sin configurar el ID Android y usa Google en la web. |

En web, La app usa el origen de Expo con una barra final para el retorno. El protocolo, host, puerto, ruta y barra final deben coincidir con la URI registrada. En iOS y Android, prueba el retorno con un development build o una compilación publicada. **En Expo Go, el acceso con Google requiere abrir la versión web o usar un development build**, porque Expo Go carece del esquema nativo de retorno. Consulta la [guía de redirecciones de Expo](https://docs.expo.dev/guides/authentication/) y la [configuración de clientes de Google](https://support.google.com/googleapi/answer/6158849).

## Backend y Twilio Verify

Copia [`backend/.env.example`](../backend/.env.example) a `backend/.env`. Define `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID` y `GOOGLE_ANDROID_CLIENT_ID` según los clientes creados. El backend verifica el ID token contra los IDs habilitados. El flujo no requiere un secreto OAuth. Añade a `WEB_ORIGINS` cada origen web autorizado para llamar a la API, reinicia el backend y configura `EXPO_PUBLIC_API_URL` en Expo si la API usa otra URL, por ejemplo `http://localhost:3000/api`.

1. En la consola de Twilio, abre **Verify → Services** y crea un servicio. Configura una longitud de código de 6 dígitos y comprueba que puedes enviar SMS a los países habilitados, incluido Chile (`+56`). Con una cuenta de prueba usa un número de destino verificado.
2. Guarda el **Account SID** (`AC…`) en `TWILIO_ACCOUNT_SID`, el **Auth Token** en `TWILIO_AUTH_TOKEN` y el **Verify Service SID** (`VA…`) en `TWILIO_VERIFY_SERVICE_SID`. Mantén estas credenciales en el backend. [Twilio Verify Services](https://www.twilio.com/docs/verify/api/service)
3. Reinicia el backend y consulta `GET /api/auth/proveedores`. Con las tres variables configuradas, teléfono devuelve `modo: "twilio"`. Si falta alguna, fuera de producción devuelve `modo: "dev"` y el código aparece en la consola del backend. Con `NODE_ENV=production` y configuración incompleta, teléfono devuelve `null`.

El código vence en 10 minutos. La app habilita el reenvío a los 30 segundos. La API aplica límites adicionales por número e IP.
