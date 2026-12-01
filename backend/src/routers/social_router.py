from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import CrearComentario, RespuestaComentario
from src.seguridad import obtener_usuario_actual
from src.services.social_service import SocialService

router = APIRouter(prefix="/api/social", tags=["Social"])

@router.get("/seguimientos", response_model=list[int])
def seguimientos(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return SocialService(db).ids_seguidos(usuario.id)


@router.get("/seguidores", response_model=list[int])
def seguidores(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return SocialService(db).ids_seguidores(usuario.id)


@router.post("/seguir/{usuario_id}")
def seguir(usuario_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return SocialService(db).alternar_seguir(usuario.id, usuario_id)


@router.post("/actividades/{actividad_id}/kudo")
def kudo(actividad_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return SocialService(db).alternar_kudo(usuario.id, actividad_id)


@router.post("/actividades/{actividad_id}/comentarios", response_model=RespuestaComentario, status_code=status.HTTP_201_CREATED)
def comentar(actividad_id: int, datos: CrearComentario, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return SocialService(db).comentar(usuario.id, actividad_id, datos.contenido)


@router.get("/actividades/{actividad_id}/comentarios", response_model=list[RespuestaComentario])
def comentarios(actividad_id: int, db: Session = Depends(get_db)):
    return SocialService(db).comentarios(actividad_id)
