# Publicar Strava

El proyecto incluye un contenedor que compila el frontend estático y lo sirve desde FastAPI. Así, la web y la API comparten una URL y los cambios de cuenta se guardan en la misma base de datos.

## URL pública

1. Sube el repositorio a GitHub y crea una cuenta en Render.
2. En Render, crea un **Blueprint** desde el repositorio y selecciona `render.yaml`.
3. Crea una base PostgreSQL administrada y proporciona su URL interna como `DATABASE_URL` cuando Render lo solicite. No uses SQLite en producción: los datos deben residir en la base compartida.
4. Render publicará el servicio y mostrará una URL `https://...onrender.com`. Esa URL sirve tanto la web como `/api`.

El repositorio no puede publicar la URL por sí solo: requiere las cuentas de GitHub/Render y la URL de PostgreSQL del propietario. El plan gratuito de Render puede suspender el servicio cuando está inactivo. Confirma los precios y límites actuales del proveedor antes de contratar una base de datos.

## APK para conectarse al servicio publicado

En PowerShell, desde `frontend`, sustituye la URL por la que Render haya asignado:

```powershell
$env:NEXT_PUBLIC_API_URL = "https://TU-SERVICIO.onrender.com"
$env:NEXT_PUBLIC_APP_URL = "https://TU-SERVICIO.onrender.com"
npm run android:apk
```

El APK se genera en `frontend\android\app\build\outputs\apk\debug\app-debug.apk`. Si no se establecen esas variables antes de compilar, el APK no tendrá una API pública configurada.

También se puede instalar el APK sin recompilarlo con una URL específica: al
abrirlo en Android, ingresa y guarda la URL HTTPS del servicio en la pantalla
de acceso. El mismo origen se usará para mensajes, fotos, QR y el resto de la
API. Todas las cuentas/dispositivos deben configurar el mismo servidor.

## Configuración pendiente para producción

- `DATABASE_URL` debe apuntar a PostgreSQL. Las bases SQLite locales no se migran automáticamente.
- Las fotos se guardan en el directorio local `backend\uploads`; un contenedor gratuito puede perderlas al reiniciarse o desplegarse. Para conservarlas, configura almacenamiento persistente o un servicio de objetos.
- El checkout Premium solo se habilita cuando se agrega `MERCADOPAGO_ACCESS_TOKEN` como variable privada del servicio. MODO y Santander todavía necesitan una integración comercial propia.
- `PUBLIC_APP_URL` debe apuntar a la misma URL HTTPS pública de Render para los retornos del checkout. El despliegue no incluye ni puede generar las credenciales de Mercado Pago.
- La URL del APK debe ser HTTPS y accesible desde el teléfono. El valor `localhost` solo funciona dentro del propio dispositivo.
- Health Connect requiere Android 8 (API 26) o superior. La sincronización solicita permiso explícito y solo importa entrenamientos con distancia y duración disponibles.
- La búsqueda de sucursales usa datos comunitarios de OpenStreetMap; no garantiza que cada sede esté afiliada ni que la información haya sido verificada por la marca.
