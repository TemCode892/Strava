from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import (
    CrearMensaje,
    RespuestaConversacion,
    RespuestaMensaje,
)
from src.seguridad import obtener_usuario_actual
from src.services.mensajes_service import MensajesService

router = APIRouter(prefix="/api/mensajes", tags=["Mensajes"])


@router.get("/", response_model=list[RespuestaConversacion])
def conversaciones(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return MensajesService(db).listar_conversaciones(usuario.id)


@router.get("/{interlocutor_id}", response_model=list[RespuestaMensaje])
def listar_mensajes(
    interlocutor_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return MensajesService(db).obtener_conversacion(usuario.id, interlocutor_id)


@router.post(
    "/{interlocutor_id}",
    response_model=RespuestaMensaje,
    status_code=status.HTTP_201_CREATED,
)
def enviar_mensaje(
    interlocutor_id: int,
    datos: CrearMensaje,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return MensajesService(db).enviar(usuario.id, interlocutor_id, datos)
