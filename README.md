# NutriPolar para escritorio y móviles

La aplicación de Windows se empaqueta con Electron. Para Android y iPhone se usa Capacitor. Ambas versiones móviles y la versión empaquetada de escritorio se conectan al mismo backend HTTPS y a la misma base de datos MongoDB Atlas.

## Requisitos

- Node.js 20 o posterior.
- Una base MongoDB accesible por el backend.
- Una URL HTTPS pública para el backend antes de compilar las apps finales.
- Para Android: Android Studio y Android SDK.
- Para iPhone: macOS, Xcode y una cuenta de Apple Developer para publicar.

## Ejecutar el proyecto localmente

1. Instala las dependencias desde la raíz:

   ```powershell
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. Copia `backend/.env.example` a `backend/.env` y configura `MONGO_URI`, `SESSION_SECRET` y `SUPERUSER_EMAIL`. No compartas ni subas `backend/.env`.
3. Inicia el backend y frontend con un solo comando:

   ```powershell
   npm run dev
   ```

   El frontend estará en `http://localhost:3000/Nurtipolar/` y la API en `http://localhost:5000`.

4. Para abrir el proyecto en Electron con recarga de desarrollo:

   ```powershell
   npm run desktop:dev
   ```

## Empaquetar para Windows 11

Despliega primero el backend (ver la sección siguiente), luego en PowerShell define la URL HTTPS pública:

```powershell
$env:DESKTOP_API_URL = "https://TU-API.onrender.com"
npm run desktop:package
```

El instalador de Windows se genera en `dist/`. La aplicación de escritorio incluye la interfaz; se conecta al backend online compartido.

El icono de la aplicación usa el logotipo NutriPolar sobre verde; vuelve a generar el instalador después de cambiarlo.

## Desplegar la aplicación web y el backend compartido

1. Asegúrate de tener MongoDB Atlas configurado y accesible desde Render.
2. En Render crea un Blueprint desde este repositorio y usa `render.yaml`. El servicio compila el frontend y el backend, y sirve ambos desde el mismo dominio para que Safari pueda conservar la cookie de sesión.
3. En Render configura `MONGO_URI` con la URL de tu base de datos y `SUPERUSER_EMAIL` con el correo de la cuenta que debe ser superusuario. Render genera `SESSION_SECRET`.
4. Espera a que el health check de `/api/health` responda correctamente y abre la URL HTTPS del servicio para usar la aplicación web (por ejemplo, `https://nutripolar-api.onrender.com`). Ya no uses la dirección de GitHub Pages para iniciar sesión: Safari bloquea allí la cookie porque la interfaz y la API están en sitios distintos.

No guardes claves reales en `render.yaml`, `.env.example` ni en el repositorio. Usa las variables secretas del panel de Render.

## Preparar Android e iPhone

Compila la interfaz con la URL del backend y sincronízala con Capacitor:

```powershell
$env:MOBILE_API_URL = "https://TU-API.onrender.com"
npm run mobile:sync
```

Para Android, abre el proyecto en Android Studio:

```powershell
npm run android:open
```

Desde Android Studio puedes probarlo en un emulador o dispositivo y generar el AAB firmado para Google Play. También se puede compilar con `npm run android:build` si el SDK está configurado.

El proyecto nativo de iOS ya está en `ios/`. Copia el proyecto a una Mac con Xcode, configura allí `MOBILE_API_URL` y ejecuta:

```powershell
npm run ios:open
```

La compilación y publicación de iOS requieren macOS y Xcode; no se pueden finalizar desde Windows. En Xcode configura el equipo de firma, prueba en un dispositivo y genera el archivo para App Store Connect. `npm run ios:open` y `npm run ios:build` deben ejecutarse desde macOS.

Cada vez que cambie el frontend, el icono o la URL del backend, ejecuta de nuevo `mobile:sync` antes de abrir o compilar el proyecto nativo.
