-- Esquema SQLite del proyecto Strava, generado desde los modelos SQLAlchemy.

-- Solo definiciones de tablas e indices; no incluye datos de ningun tipo.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS comercios_adheridos (
	id INTEGER NOT NULL,
	nombre VARCHAR(120) NOT NULL,
	rubro VARCHAR(60) NOT NULL,
	direccion VARCHAR(200) NOT NULL,
	ciudad VARCHAR(80) NOT NULL,
	latitud FLOAT NOT NULL,
	longitud FLOAT NOT NULL,
	es_patrocinador BOOLEAN NOT NULL,
	activo BOOLEAN NOT NULL,
	PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS usuarios (
	id INTEGER NOT NULL,
	nombre VARCHAR(100) NOT NULL,
	apellido VARCHAR(100) NOT NULL,
	correo VARCHAR(150) NOT NULL,
	contrasena_hash VARCHAR(255) NOT NULL,
	edad INTEGER NOT NULL,
	ciudad VARCHAR(100),
	biografia VARCHAR(1000),
	peso_kg FLOAT,
	es_administrador BOOLEAN NOT NULL,
	PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS clubes (
	id INTEGER NOT NULL,
	creador_id INTEGER NOT NULL,
	nombre VARCHAR(120) NOT NULL,
	descripcion VARCHAR(1000),
	ciudad VARCHAR(80),
	tipo_deporte VARCHAR(40) NOT NULL,
	privado BOOLEAN NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(creador_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	UNIQUE (nombre)
);

CREATE TABLE IF NOT EXISTS equipamiento (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	tipo VARCHAR(40) NOT NULL,
	nombre VARCHAR(100) NOT NULL,
	marca VARCHAR(80) NOT NULL,
	modelo VARCHAR(80) NOT NULL,
	distancia_acumulada_metros FLOAT NOT NULL,
	distancia_maxima_metros FLOAT NOT NULL,
	es_principal BOOLEAN NOT NULL,
	retirado BOOLEAN NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS lotes_stravacoins (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	cantidad_inicial INTEGER NOT NULL,
	cantidad_disponible INTEGER NOT NULL,
	fecha_obtencion DATETIME NOT NULL,
	fecha_vencimiento DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recompensas_comercio (
	id INTEGER NOT NULL,
	comercio_id INTEGER NOT NULL,
	titulo VARCHAR(120) NOT NULL,
	descripcion VARCHAR(300),
	costo_stravacoins INTEGER NOT NULL,
	cupo_diario_maximo INTEGER NOT NULL,
	activa BOOLEAN NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(comercio_id) REFERENCES comercios_adheridos (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS registro_distancia_diaria (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	fecha DATE NOT NULL,
	distancia_total_metros FLOAT NOT NULL,
	stravacoins_generados INTEGER NOT NULL,
	fuente_datos VARCHAR(50) NOT NULL,
	ultima_sincronizacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_usuario_fecha_distancia UNIQUE (usuario_id, fecha),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS retos (
	id INTEGER NOT NULL,
	creador_id INTEGER NOT NULL,
	nombre VARCHAR(120) NOT NULL,
	descripcion VARCHAR(1000),
	tipo_objetivo VARCHAR(40) NOT NULL,
	meta_valor FLOAT NOT NULL,
	tipo_deporte VARCHAR(40),
	fecha_inicio DATETIME NOT NULL,
	fecha_fin DATETIME NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(creador_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rutas_planificadas (
	id INTEGER NOT NULL,
	creador_id INTEGER NOT NULL,
	nombre VARCHAR(120) NOT NULL,
	descripcion VARCHAR(1000),
	ciudad VARCHAR(80),
	tipo_deporte VARCHAR(40) NOT NULL,
	distancia_metros FLOAT NOT NULL,
	desnivel_positivo_metros FLOAT NOT NULL,
	dificultad VARCHAR(20) NOT NULL,
	trazado_gps JSON,
	publica BOOLEAN NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(creador_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS segmentos (
	id INTEGER NOT NULL,
	creador_id INTEGER NOT NULL,
	nombre VARCHAR(120) NOT NULL,
	ciudad VARCHAR(80),
	tipo_deporte VARCHAR(40) NOT NULL,
	distancia_metros FLOAT NOT NULL,
	desnivel_positivo_metros FLOAT NOT NULL,
	pendiente_promedio_porcentaje FLOAT NOT NULL,
	lat_inicio FLOAT NOT NULL,
	lon_inicio FLOAT NOT NULL,
	lat_fin FLOAT NOT NULL,
	lon_fin FLOAT NOT NULL,
	trazado_gps JSON,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(creador_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS seguidores (
	id INTEGER NOT NULL,
	seguidor_id INTEGER NOT NULL,
	seguido_id INTEGER NOT NULL,
	fecha_creacion DATETIME,
	PRIMARY KEY (id),
	CONSTRAINT uq_seguidor_seguido UNIQUE (seguidor_id, seguido_id),
	FOREIGN KEY(seguidor_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(seguido_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS actividades (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	equipamiento_id INTEGER,
	titulo VARCHAR(150) NOT NULL,
	descripcion VARCHAR(1000),
	tipo_deporte VARCHAR(40) NOT NULL,
	distancia_metros FLOAT NOT NULL,
	duracion_segundos INTEGER NOT NULL,
	desnivel_positivo_metros FLOAT NOT NULL,
	calorias INTEGER,
	ritmo_promedio_min_km FLOAT,
	velocidad_promedio_kmh FLOAT,
	ruta_gps JSON,
	foto_url VARCHAR(500),
	fuente_externa VARCHAR(32),
	id_externo VARCHAR(200),
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(equipamiento_id) REFERENCES equipamiento (id) ON DELETE SET NULL,
	CONSTRAINT uq_actividad_fuente_externa UNIQUE (usuario_id, fuente_externa, id_externo)
);

CREATE TABLE IF NOT EXISTS canjes_stravacoins (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	comercio_id INTEGER NOT NULL,
	recompensa_id INTEGER NOT NULL,
	stravacoins_gastados INTEGER NOT NULL,
	codigo_validacion_vivo VARCHAR(20) NOT NULL,
	fecha_canje DATETIME NOT NULL,
	expira_validacion_en DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(comercio_id) REFERENCES comercios_adheridos (id) ON DELETE CASCADE,
	FOREIGN KEY(recompensa_id) REFERENCES recompensas_comercio (id) ON DELETE CASCADE,
	UNIQUE (codigo_validacion_vivo)
);

CREATE TABLE IF NOT EXISTS miembros_club (
	id INTEGER NOT NULL,
	club_id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	rol VARCHAR(20) NOT NULL,
	fecha_union DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_club_usuario UNIQUE (club_id, usuario_id),
	FOREIGN KEY(club_id) REFERENCES clubes (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS participaciones_reto (
	id INTEGER NOT NULL,
	reto_id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	progreso FLOAT NOT NULL,
	completado BOOLEAN NOT NULL,
	fecha_inscripcion DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_reto_usuario UNIQUE (reto_id, usuario_id),
	FOREIGN KEY(reto_id) REFERENCES retos (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comentarios (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	actividad_id INTEGER NOT NULL,
	contenido VARCHAR NOT NULL,
	fecha_creacion DATETIME,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(actividad_id) REFERENCES actividades (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS esfuerzos_segmento (
	id INTEGER NOT NULL,
	segmento_id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	actividad_id INTEGER,
	tiempo_segundos INTEGER NOT NULL,
	velocidad_promedio_kmh FLOAT NOT NULL,
	ritmo_promedio_min_km FLOAT,
	validado_gps BOOLEAN NOT NULL,
	fecha_esfuerzo DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(segmento_id) REFERENCES segmentos (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(actividad_id) REFERENCES actividades (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS kudos (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	actividad_id INTEGER NOT NULL,
	fecha_creacion DATETIME,
	PRIMARY KEY (id),
	CONSTRAINT uq_usuario_actividad_kudo UNIQUE (usuario_id, actividad_id),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(actividad_id) REFERENCES actividades (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notificaciones (
	id INTEGER NOT NULL,
	usuario_destino_id INTEGER NOT NULL,
	usuario_origen_id INTEGER NOT NULL,
	tipo VARCHAR(40) NOT NULL,
	mensaje VARCHAR(255) NOT NULL,
	actividad_id INTEGER,
	leida BOOLEAN NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(usuario_destino_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_origen_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(actividad_id) REFERENCES actividades (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rutas_guardadas (
	id INTEGER NOT NULL,
	ruta_id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_ruta_guardada_usuario UNIQUE (ruta_id, usuario_id),
	FOREIGN KEY(ruta_id) REFERENCES rutas_planificadas (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mensajes_directos (
	id INTEGER NOT NULL,
	remitente_id INTEGER NOT NULL,
	destinatario_id INTEGER NOT NULL,
	contenido VARCHAR(2000) NOT NULL,
	leido BOOLEAN NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(remitente_id) REFERENCES usuarios (id) ON DELETE CASCADE,
	FOREIGN KEY(destinatario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS eventos_comunidad (
	id INTEGER NOT NULL,
	creador_id INTEGER NOT NULL,
	titulo VARCHAR(120) NOT NULL,
	descripcion VARCHAR(1000),
	categoria VARCHAR(20) NOT NULL,
	tipo_deporte VARCHAR(40) NOT NULL,
	fecha_inicio DATETIME NOT NULL,
	ubicacion VARCHAR(200) NOT NULL,
	ciudad VARCHAR(80),
	latitud FLOAT,
	longitud FLOAT,
	distancia_metros FLOAT,
	fecha_creacion DATETIME NOT NULL,
	activo BOOLEAN NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(creador_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inscripciones_evento (
	id INTEGER NOT NULL,
	evento_id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	fecha_inscripcion DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_evento_usuario UNIQUE (evento_id, usuario_id),
	FOREIGN KEY(evento_id) REFERENCES eventos_comunidad (id) ON DELETE CASCADE,
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS planes_premium (
	id INTEGER NOT NULL,
	proveedor VARCHAR(30) NOT NULL,
	precio_mensual_ars FLOAT NOT NULL,
	dias_prueba INTEGER NOT NULL,
	id_plan_proveedor VARCHAR(120) NOT NULL,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (id_plan_proveedor)
);

CREATE TABLE IF NOT EXISTS suscripciones_premium (
	id INTEGER NOT NULL,
	usuario_id INTEGER NOT NULL,
	proveedor VARCHAR(30) NOT NULL,
	id_suscripcion_proveedor VARCHAR(120) NOT NULL,
	referencia_externa VARCHAR(80) NOT NULL,
	url_checkout VARCHAR(1000) NOT NULL,
	estado VARCHAR(30) NOT NULL,
	fecha_actualizacion_proveedor DATETIME,
	fecha_creacion DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_suscripcion_usuario_proveedor UNIQUE (usuario_id, proveedor),
	UNIQUE (id_suscripcion_proveedor),
	UNIQUE (referencia_externa),
	FOREIGN KEY(usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_actividades_id ON actividades (id);

CREATE INDEX IF NOT EXISTS ix_canjes_stravacoins_comercio_id ON canjes_stravacoins (comercio_id);

CREATE INDEX IF NOT EXISTS ix_canjes_stravacoins_fecha_canje ON canjes_stravacoins (fecha_canje);

CREATE INDEX IF NOT EXISTS ix_canjes_stravacoins_id ON canjes_stravacoins (id);

CREATE INDEX IF NOT EXISTS ix_canjes_stravacoins_usuario_id ON canjes_stravacoins (usuario_id);

CREATE INDEX IF NOT EXISTS ix_comercios_adheridos_id ON comercios_adheridos (id);

CREATE INDEX IF NOT EXISTS ix_equipamiento_id ON equipamiento (id);

CREATE INDEX IF NOT EXISTS ix_lotes_stravacoins_fecha_vencimiento ON lotes_stravacoins (fecha_vencimiento);

CREATE INDEX IF NOT EXISTS ix_lotes_stravacoins_id ON lotes_stravacoins (id);

CREATE INDEX IF NOT EXISTS ix_lotes_stravacoins_usuario_id ON lotes_stravacoins (usuario_id);

CREATE INDEX IF NOT EXISTS ix_mensajes_conversacion ON mensajes_directos (remitente_id, destinatario_id, id);

CREATE INDEX IF NOT EXISTS ix_recompensas_comercio_id ON recompensas_comercio (id);

CREATE INDEX IF NOT EXISTS ix_registro_distancia_diaria_fecha ON registro_distancia_diaria (fecha);

CREATE INDEX IF NOT EXISTS ix_registro_distancia_diaria_id ON registro_distancia_diaria (id);

CREATE INDEX IF NOT EXISTS ix_registro_distancia_diaria_usuario_id ON registro_distancia_diaria (usuario_id);

CREATE UNIQUE INDEX IF NOT EXISTS ix_usuarios_correo ON usuarios (correo);

CREATE INDEX IF NOT EXISTS ix_usuarios_id ON usuarios (id);
