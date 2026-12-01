from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import RespuestaNotificacion
from src.seguridad import obtener_usuario_actual
from src.services.notificacion_service import NotificacionService

router = APIRouter(prefix="/api/notificaciones", tags=["Notificaciones"])


@router.get("/", response_model=list[RespuestaNotificacion])
def listar(usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return NotificacionService(db).listar(usuario.id)


@router.patch("/{notificacion_id}/leer", response_model=RespuestaNotificacion)
def leer(notificacion_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return NotificacionService(db).marcar_leida(notificacion_id, usuario.id)


@router.patch("/leer-todas")
def leer_todas(usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return NotificacionService(db).marcar_todas(usuario.id)
