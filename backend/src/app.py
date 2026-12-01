import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from src.db.connection import Base, engine
from src.db.models.actividad_model import Actividad
from src.db.models.comunidad_model import (
    Club,
    MiembroClub,
    ParticipacionReto,
    Reto,
    RutaPlanificada,
    RutaGuardada,
)
from src.db.models.equipamiento_model import Equipamiento
from src.db.models.evento_model import EventoComunidad, InscripcionEvento
from src.db.models.mensaje_model import MensajeDirecto
from src.db.models.premium_model import PlanPremium, SuscripcionPremium
from src.db.models.notificacion_model import Notificacion
from src.db.models.segmento_model import EsfuerzoSegmento, Segmento
from src.db.models.social_model import Comentario, Kudo, Seguidor
from src.db.models.stravacoins_model import (
    CanjeStravaCoins,
    ComercioAdherido,
    LoteStravaCoins,
    RegistroDistanciaDiaria,
    RecompensaComercio,
)
from src.db.models.usuario_model import Usuario
from src.routers import (
    actividad_router,
    autenticacion_router,
    comunidad_router,
    equipamiento_router,
    eventos_router,
    mensajes_router,
    premium_router,
    notificacion_router,
    segmento_router,
    social_router,
    stravacoins_router,
    ubicaciones_router,
    usuario_router,
)

MODELOS = (
    Usuario,
    Actividad,
    Equipamiento,
    Comentario,
    Kudo,
    Seguidor,
    Notificacion,
    EsfuerzoSegmento,
    Segmento,
    Club,
    MiembroClub,
    ParticipacionReto,
    Reto,
    RutaPlanificada,
    RutaGuardada,
    EventoComunidad,
    InscripcionEvento,
    MensajeDirecto,
    PlanPremium,
    SuscripcionPremium,
    CanjeStravaCoins,
    ComercioAdherido,
    LoteStravaCoins,
    RegistroDistanciaDiaria,
    RecompensaComercio,
)

Base.metadata.create_all(
    bind=engine,
    tables=[modelo.__table__ for modelo in MODELOS],
)

columnas_actividad = {
    columna["name"] for columna in inspect(engine).get_columns("actividades")
}
if "foto_url" not in columnas_actividad:
    with engine.begin() as conexion:
        conexion.execute(
            text("ALTER TABLE actividades ADD COLUMN foto_url VARCHAR(500)")
        )
for columna, tipo in (("fuente_externa", "VARCHAR(32)"), ("id_externo", "VARCHAR(200)")):
    if columna not in columnas_actividad:
        with engine.begin() as conexion:
            conexion.execute(
                text(f"ALTER TABLE actividades ADD COLUMN {columna} {tipo}")
            )

restricciones_actividad = {
    restriccion.get("name")
    for restriccion in inspect(engine).get_unique_constraints("actividades")
}
indices_actividad = {
    indice.get("name")
    for indice in inspect(engine).get_indexes("actividades")
}
if "uq_actividad_fuente_externa" not in restricciones_actividad | indices_actividad:
    with engine.begin() as conexion:
        conexion.execute(
            text(
                "CREATE UNIQUE INDEX uq_actividad_fuente_externa "
                "ON actividades (usuario_id, fuente_externa, id_externo)"
            )
        )

columnas_esfuerzo = {
    columna["name"] for columna in inspect(engine).get_columns("esfuerzos_segmento")
}
if "validado_gps" not in columnas_esfuerzo:
    with engine.begin() as conexion:
        conexion.execute(
            text(
                "ALTER TABLE esfuerzos_segmento "
                "ADD COLUMN validado_gps BOOLEAN NOT NULL DEFAULT FALSE"
            )
        )

app = FastAPI(
    title="Strava Clone API",
    description="API de actividades, fotos, equipamiento, segmentos, comunidad, retos, rutas y StravaCoins.",
    version="3.0.0",
)

UPLOADS_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOADS_DIR)),
    name="uploads",
)

origenes = [
    origen.strip()
    for origen in os.getenv(
        "ORIGENES_CORS",
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://127.0.0.1:5173,https://localhost",
    ).split(",")
    if origen.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origenes,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(autenticacion_router.router)
app.include_router(usuario_router.router)
app.include_router(actividad_router.router)
app.include_router(equipamiento_router.router)
app.include_router(social_router.router)
app.include_router(notificacion_router.router)
app.include_router(segmento_router.router)
app.include_router(comunidad_router.router)
app.include_router(eventos_router.router)
app.include_router(mensajes_router.router)
app.include_router(premium_router.router)
app.include_router(stravacoins_router.router)
app.include_router(ubicaciones_router.router)


@app.get("/health")
def health():
    return {"status": "ok"}


FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend" / "out"
if FRONTEND_DIR.is_dir():
    app.mount(
        "/",
        StaticFiles(directory=str(FRONTEND_DIR), html=True),
        name="frontend",
    )
