from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import CrearEvento, RespuestaEvento
from src.seguridad import obtener_usuario_actual
from src.services.eventos_service import EventosService

router = APIRouter(prefix="/api/eventos", tags=["Eventos"])


@router.get("/", response_model=list[RespuestaEvento])
def listar_eventos(db: Session = Depends(get_db)):
    return EventosService(db).listar()


@router.post("/", response_model=RespuestaEvento, status_code=status.HTTP_201_CREATED)
def crear_evento(
    datos: CrearEvento,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return EventosService(db).crear(usuario.id, datos)


@router.get("/mis-inscripciones", response_model=list[int])
def mis_inscripciones(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return EventosService(db).ids_inscritos(usuario.id)


@router.post("/{evento_id}/inscripcion")
def alternar_inscripcion(
    evento_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return EventosService(db).alternar_inscripcion(evento_id, usuario.id)
