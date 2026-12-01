-- Ejecutar una vez en pgAdmin sobre la base PostgreSQL del proyecto.
-- La aplicacion tambien agrega la columna automaticamente al iniciar.
ALTER TABLE public.actividades
    ADD COLUMN IF NOT EXISTS foto_url VARCHAR(500);
