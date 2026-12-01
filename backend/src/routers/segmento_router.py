from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import (
    CrearSegmento,
    FilaClasificacion,
    RegistrarEsfuerzo,
    RespuestaEsfuerzo,
    RespuestaSegmento,
)
from src.seguridad import obtener_usuario_actual
from src.services.segmento_service import SegmentoService

router = APIRouter(prefix="/api/segmentos", tags=["Segmentos y KOM"])


@router.post("/", response_model=RespuestaSegmento, status_code=status.HTTP_201_CREATED)
def crear(datos: CrearSegmento, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return SegmentoService(db).crear(usuario.id, datos)


@router.get("/", response_model=list[RespuestaSegmento])
def listar(tipo_deporte: str | None = None, ciudad: str | None = None, db: Session = Depends(get_db)):
    return SegmentoService(db).listar(tipo_deporte, ciudad)


@router.get("/{segmento_id}", response_model=RespuestaSegmento)
def obtener(segmento_id: int, db: Session = Depends(get_db)):
    return SegmentoService(db).obtener(segmento_id)


@router.post("/{segmento_id}/esfuerzos", response_model=RespuestaEsfuerzo, status_code=status.HTTP_201_CREATED)
def registrar_esfuerzo(segmento_id: int, datos: RegistrarEsfuerzo, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return SegmentoService(db).registrar_esfuerzo(segmento_id, usuario.id, datos)


@router.get("/{segmento_id}/clasificacion", response_model=list[FilaClasificacion])
def clasificacion(segmento_id: int, db: Session = Depends(get_db)):
    return SegmentoService(db).clasificacion(segmento_id)
