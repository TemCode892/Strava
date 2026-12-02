# Kino frontend

## Ejecutar en local

Inicia el backend FastAPI en el puerto 8000 y luego ejecuta:

```powershell
cd frontend
npm install
npm run dev
```

Abre `http://localhost:3000`. Inicia sesión o crea una cuenta. Las pantallas
consultan los datos del backend; una cuenta nueva empieza sin actividades ni
saldo inventados.

La URL predeterminada de la API es `https://strava-92n1.onrender.com`. Puedes
configurar `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_APP_URL` en
`frontend/.env.local`; las variables necesarias están documentadas en
`.env.example`. Para desarrollo con un backend local, cambia la URL de API a
`http://localhost:8000`. El backend debe permitir el origen del frontend
mediante `ORIGENES_CORS`.

## Identidad visual

La imagen original de Kino está en `public/kino-icon-original.png`. El favicon
web y los iconos mipmap/adaptativos de Android se generan desde esa imagen. La
paleta global está definida al inicio de `app/globals.css`.

## Funciones conectadas y límites

- Registro, inicio de sesión, perfiles, seguimiento, actividades, equipamiento,
  billetera, canjes y ranking usan la API FastAPI.
- Las actividades manuales y GPS se guardan en la API. El GPS requiere permisos
  de ubicación; en Android el seguimiento usa el servicio nativo en segundo
  plano y muestra su notificación persistente.
- Las fotos JPEG, PNG y WebP (máximo 10 MB) se suben a
  `/api/actividades/{actividad_id}/foto` y se sirven desde `/uploads`.
- Calendario, estadísticas y progreso se calculan con actividades reales.
- Desde Calendario se pueden agregar actividades manuales para la fecha
  seleccionada; no se permiten fechas futuras.
- Los mapas se basan en OpenStreetMap; la búsqueda usa Nominatim y las rutas
  calculadas usan el servicio público OSRM. Esos servicios pueden limitar
  peticiones y no ofrecen un SLA de producción.
- Las actividades con puntos GPS muestran un trazado interactivo sobre el mapa.
- Rutas, favoritos, clubes, retos, eventos, inscripciones, mensajes y
  notificaciones se guardan en la API. Para sincronizar varias cuentas y
  dispositivos, todos deben usar el mismo backend conectado a PostgreSQL.
- En Android, la pantalla de Notificaciones permite pedir permiso y lanzar una
  notificación local de prueba. No hay envío de notificaciones push desde el
  backend.
- Health Connect puede importar entrenamientos autorizados de los últimos 30
  días en Android. Se guardan con un identificador externo para evitar
  duplicados; la app solo lee entrenamientos y no escribe en Health Connect.
- Los segmentos calculan tiempos usando los puntos y tiempos GPS de una
  actividad propia que coincide con el trazado. Los tiempos ingresados a mano
  siguen disponibles, pero quedan marcados como declarados y no reciben KOM.
- Las tiendas y sedes se buscan en vivo en OpenStreetMap y se muestran en el
  mapa de la app. Son datos cartográficos comunitarios, no una confirmación
  oficial de cada marca.
- Los mensajes se actualizan entre dispositivos mediante consultas cada cuatro
  segundos. No hay WebSockets ni notificaciones push.
- El catálogo de recompensas y canjes viene del backend. El directorio de marcas
  es informativo; no confirma descuentos ni acuerdos comerciales. Si el catálogo
  real está vacío, no se muestran recompensas inventadas.
- Premium muestra beneficios, precio y prueba de 7 días. Mercado Pago requiere
  configurar `MERCADOPAGO_ACCESS_TOKEN` como secreto del backend. MODO y
  Santander siguen pendientes de integración y credenciales comerciales.
- El QR escaneable abre un perfil público con datos básicos. Para escanearlo
  desde otro teléfono, la app necesita una URL HTTPS pública.

## Aplicación Android

El frontend se exporta como sitio estático y se empaqueta con Capacitor. Para
generar un APK de depuración desde Windows:

1. Instala Android Studio con Android SDK Platform 35 o superior y configura
   una URL HTTPS accesible desde el teléfono. `localhost` apunta al teléfono,
   no al PC. Health Connect requiere Android 8.0 (API 26) o superior.
2. Desde `frontend`, define la URL antes de compilar:

   ```powershell
   $env:NEXT_PUBLIC_API_URL="https://tu-servicio.example"
   $env:NEXT_PUBLIC_APP_URL="https://tu-servicio.example"
   npm run android:apk
   ```

3. El APK queda en
   `frontend\android\app\build\outputs\apk\debug\app-debug.apk`.

Si no preconfiguraste la URL en la compilación, el APK permite ingresar la URL
HTTPS del servidor desde la pantalla de acceso. Usa la misma URL en cada
dispositivo.

El APK de depuración es instalable para pruebas, pero no está firmado para
publicarlo en Play Store. Las restricciones de batería del fabricante Samsung
pueden afectar el GPS en segundo plano.

## Publicación y varios dispositivos

Consulta [`DEPLOYMENT.md`](../DEPLOYMENT.md) para publicar la web y API con
`Dockerfile` y `render.yaml`. El repositorio no puede crear una URL pública por
sí solo: se necesita una cuenta de hosting y configurar una base PostgreSQL
compartida. Las bases SQLite locales no se migran automáticamente; las fotos
requieren almacenamiento persistente para sobrevivir a despliegues.

No guardes credenciales ni secretos en variables `NEXT_PUBLIC_*`.
