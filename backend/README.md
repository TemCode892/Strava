# Strava Clone API

API FastAPI completa con SQLAlchemy y Pydantic.

## Ejecucion

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn src.app:app --reload --port 8000
```

Abrir `http://localhost:8000/docs`.

## Modulos

- Registro, login y perfiles
- Actividades, estadísticas y récords personales
- Equipamiento y desgaste
- Seguidores, kudos y comentarios (incluye consulta de IDs de seguidores)
- Notificaciones
- Segmentos y clasificación KOM/QOM
- Clubes y membresías
- Retos y progreso
- Rutas planificadas
- Mensajes directos persistidos y sincronizados entre dispositivos
- Eventos comunitarios e inscripciones
- Suscripción Premium y checkout de Mercado Pago (requiere token privado)
- StravaCoins: distancia multideporte, billetera, comercios, recompensas, canjes presenciales y ranking semanal
- Los canjes autenticados también se pueden consultar en
  `GET /api/stravacoins/canjes`; cada usuario solo ve sus propios canjes.

El archivo `.env` permite usar SQLite en desarrollo o PostgreSQL mediante
`DATABASE_URL`. En producción (`APP_ENV=production`) la aplicación exige
PostgreSQL para que varias cuentas y dispositivos compartan datos. Si existe
`frontend/out`, FastAPI sirve también la web estática desde `/`. Consulta
[`DEPLOYMENT.md`](../DEPLOYMENT.md) para publicar la web y API bajo una URL HTTPS.

## Esquema SQL

`src/db/tables.sql` contiene solamente el esquema SQLite. No contiene registros
inventados ni una copia de los datos reales; esos datos permanecen en la base
de datos y se consultan en vivo desde pgAdmin.

Para ver los datos PostgreSQL en pgAdmin sin permitir cambios:

1. Conectate en pgAdmin a la base que contiene los datos reales y abre el Query Tool.
2. Ejecuta `src/db/postgresql_lectura_solo.sql` como propietario/administrador.
3. En pgAdmin crea un usuario de inicio de sesión dedicado, sin privilegios de
   superusuario y sin pertenencia a otros roles con permisos, y usa una contraseña
   propia. No guardes esa contraseña en este archivo.
4. Concede a ese usuario el rol `strava_consulta_solo_lectura` desde la pestaña
   Membership de pgAdmin.
5. Conectate con ese usuario para consultar las tablas. La tabla `usuarios` se
   muestra mediante `usuarios_para_consulta`, que omite el hash de contraseña.

En el Query Tool puedes ver las filas actuales con:

```sql
SELECT * FROM public.actividades ORDER BY fecha_creacion DESC;
SELECT * FROM public.usuarios_para_consulta;
```

El usuario de lectura ve las actualizaciones al consultar de nuevo la base. No
se exportan ni duplican filas. Para acceder desde otra computadora, PostgreSQL
debe aceptar conexiones de esa red de forma segura; no expongas el puerto a
Internet sin firewall/VPN.
Vuelve a ejecutar el SQL de lectura tras crear tablas nuevas para otorgarles
permisos `SELECT`.

El backend necesita su propio usuario PostgreSQL con permisos de escritura para
guardar actividades y fotos; no uses la cuenta de solo lectura del visor en
`DATABASE_URL`.

La columna `foto_url` se agrega automáticamente al iniciar la aplicación. Si
necesitas aplicarla directamente desde pgAdmin, ejecuta
`src/db/migracion_foto_actividad_postgresql.sql`.

Las fotos se guardan en `backend/uploads` y se sirven desde `/uploads`. Para que
se muestren al resto de usuarios, las imágenes servidas desde `/uploads` son
públicas. Para guardar actividades nuevas en la misma PostgreSQL de pgAdmin,
configura `DATABASE_URL` en tu `.env` local con la conexión a esa base; el
`.env` actual del proyecto usa SQLite.

Los mapas usan teselas de OpenStreetMap, búsqueda pública de Nominatim y
trazados del servicio público OSRM. Esos servicios pueden limitar peticiones y
no ofrecen garantía de disponibilidad. Los tiempos de segmentos son declarados
por usuarios y no se validan automáticamente con GPS.

El checkout Premium crea una suscripción con 7 días de prueba y precio
configurable (`PREMIUM_TRIAL_DAYS`, `PREMIUM_PRICE_ARS`). Mercado Pago requiere
`MERCADOPAGO_ACCESS_TOKEN`; MODO y Santander no están conectados hasta disponer
de sus credenciales y acuerdos comerciales.

El endpoint autenticado `POST /api/actividades/{actividad_id}/foto` recibe el
campo multipart `file` y acepta JPEG, PNG o WebP de hasta 10 MB. Solo el dueño
de la actividad puede adjuntar o reemplazar su foto.

## Exportar todo el proyecto a PDF

Desde esta carpeta se genera un PDF con el código y la configuración del
frontend y del backend:

```powershell
python generar_pdf_backend.py
```

El informe se guarda como `backend\programa_completo.pdf`. También se puede
elegir otra ruta de salida con `python generar_pdf_backend.py C:\ruta\informe.pdf`.
El PDF omite secretos, bases de datos, dependencias instaladas y compilaciones.
