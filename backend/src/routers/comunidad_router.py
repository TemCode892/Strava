from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas import RespuestaActividad
from src.schemas.comunidad import (
    CrearClub,
    CrearReto,
    CrearRutaPlanificada,
    RespuestaClub,
    RespuestaParticipacionReto,
    ProgresoReto,
    RespuestaReto,
    RespuestaRutaPlanificada,
)
from src.seguridad import obtener_usuario_actual
from src.services.comunidad_service import ComunidadService
from src.services.premium_service import PremiumService

router = APIRouter(prefix="/api", tags=["Comunidades"])


@router.post("/clubes", response_model=RespuestaClub)
def crear_club(datos: CrearClub, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).crear_club(usuario.id, datos)


@router.get("/clubes", response_model=list[RespuestaClub])
def listar_clubes(ciudad: str | None = None, db: Session = Depends(get_db)):
    return ComunidadService(db).listar_clubes(ciudad)

@router.get("/clubes/mis-membresias", response_model=list[int])
def mis_membresias(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ComunidadService(db).ids_clubes_usuario(usuario.id)


@router.post("/clubes/{club_id}/membresia")
def membresia(club_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).alternar_membresia(club_id, usuario.id)


@router.get("/clubes/{club_id}/miembros")
def miembros_club(club_id: int, db: Session = Depends(get_db)):
    return ComunidadService(db).listar_miembros_club(club_id)


@router.get("/clubes/{club_id}/actividades", response_model=list[RespuestaActividad])
def actividades_club(club_id: int, db: Session = Depends(get_db)):
    return ComunidadService(db).obtener_actividades_club(club_id)


@router.post("/retos", response_model=RespuestaReto)
def crear_reto(datos: CrearReto, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).crear_reto(usuario.id, datos)


@router.get("/retos", response_model=list[RespuestaReto])
def listar_retos(db: Session = Depends(get_db)):
    return ComunidadService(db).listar_retos()

@router.get("/retos/mis-inscripciones", response_model=list[ProgresoReto])
def mis_inscripciones(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ComunidadService(db).progresos_usuario(usuario.id)


@router.post("/retos/{reto_id}/inscripcion", response_model=RespuestaParticipacionReto)
def inscribir_reto(reto_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).inscribir(reto_id, usuario.id)


@router.post("/retos/{reto_id}/inscribirse", response_model=RespuestaParticipacionReto)
def inscribirse_reto(reto_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).inscribir(reto_id, usuario.id)


@router.delete("/retos/{reto_id}/inscripcion")
def desinscribir_reto(
    reto_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ComunidadService(db).desinscribir(reto_id, usuario.id)


@router.get("/retos/{reto_id}/mi-progreso", response_model=ProgresoReto)
def progreso_reto(reto_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return ComunidadService(db).mi_progreso(reto_id, usuario.id)


@router.post("/rutas", response_model=RespuestaRutaPlanificada)
def crear_ruta(datos: CrearRutaPlanificada, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    PremiumService(db).exigir_activo(usuario)
    return ComunidadService(db).crear_ruta(usuario.id, datos)


@router.get("/rutas", response_model=list[RespuestaRutaPlanificada])
def listar_rutas(ciudad: str | None = None, publica: bool | None = None, db: Session = Depends(get_db)):
    return ComunidadService(db).listar_rutas(ciudad, publica)


@router.get("/rutas/mis-favoritas", response_model=list[int])
def mis_rutas_favoritas(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ComunidadService(db).ids_rutas_guardadas(usuario.id)


@router.post("/rutas/{ruta_id}/guardar")
def alternar_ruta_guardada(
    ruta_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    PremiumService(db).exigir_activo(usuario)
    return ComunidadService(db).alternar_ruta_guardada(ruta_id, usuario.id)


@router.delete("/rutas/{ruta_id}", status_code=204)
def eliminar_ruta(ruta_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    ComunidadService(db).eliminar_ruta(ruta_id, usuario.id)
