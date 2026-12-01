-- Ejecutar como propietario de la base en pgAdmin, conectado a la base Strava.
-- Crea permisos de solo lectura sobre los datos existentes y la vista de usuarios.
-- No contiene contrasenas, datos de ejemplo ni copia datos fuera de PostgreSQL.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_roles
        WHERE rolname = 'strava_consulta_solo_lectura'
    ) THEN
        EXECUTE 'CREATE ROLE strava_consulta_solo_lectura NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION';
    END IF;
END
$$;

REVOKE CREATE ON SCHEMA public FROM strava_consulta_solo_lectura;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public
    FROM strava_consulta_solo_lectura;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public
    FROM strava_consulta_solo_lectura;

ALTER ROLE strava_consulta_solo_lectura
    NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

DO $$
BEGIN
    EXECUTE format(
        'GRANT CONNECT ON DATABASE %I TO strava_consulta_solo_lectura',
        current_database()
    );
END
$$;

GRANT USAGE ON SCHEMA public TO strava_consulta_solo_lectura;

DO $$
DECLARE
    tabla record;
BEGIN
    FOR tabla IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename <> 'usuarios'
    LOOP
        EXECUTE format(
            'GRANT SELECT ON TABLE %I.%I TO strava_consulta_solo_lectura',
            'public',
            tabla.tablename
        );
    END LOOP;
END
$$;

CREATE OR REPLACE VIEW public.usuarios_para_consulta AS
SELECT
    id,
    nombre,
    apellido,
    correo,
    edad,
    ciudad,
    biografia,
    peso_kg,
    es_administrador
FROM public.usuarios;

GRANT SELECT ON public.usuarios_para_consulta
    TO strava_consulta_solo_lectura;
