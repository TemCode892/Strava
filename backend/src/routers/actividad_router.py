from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas import CrearActividad, RespuestaActividad, RespuestaFoto
from src.seguridad import obtener_usuario_actual
from src.services.actividad_service import ActividadService
from src.services.foto_service import eliminar_foto, guardar_foto

router = APIRouter(prefix="/api/actividades", tags=["Actividades"])


@router.post("/", response_model=RespuestaActividad, status_code=status.HTTP_201_CREATED)
def crear(
    datos: CrearActividad,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ActividadService(db).crear(usuario.id, datos)


@router.post(
    "/{actividad_id}/foto",
    response_model=RespuestaFoto,
    status_code=status.HTTP_200_OK,
)
async def subir_foto(
    actividad_id: int,
    file: UploadFile = File(...),
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    servicio = ActividadService(db)
    actividad = servicio.obtener(actividad_id)
    if actividad.usuario_id != usuario.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para modificar esta actividad",
        )

    foto_url = await guardar_foto(file)
    foto_anterior = actividad.foto_url
    try:
        servicio.actualizar_foto(actividad_id, usuario.id, foto_url)
    except SQLAlchemyError:
        db.rollback()
        eliminar_foto(foto_url)
        raise

    eliminar_foto(foto_anterior)

    return {"foto_url": foto_url}


@router.get("/feed", response_model=list[RespuestaActividad])
def feed(
    skip: int = 0,
    limit: int = 20,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ActividadService(db).obtener_feed(usuario.id, skip, limit)


@router.get("/records-personales")
def records(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ActividadService(db).records(usuario.id)


@router.get("/usuario/{usuario_id}", response_model=list[RespuestaActividad])
def listar_usuario(usuario_id: int, db: Session = Depends(get_db)):
    return ActividadService(db).listar_usuario(usuario_id)


@router.get("/{actividad_id}", response_model=RespuestaActividad)
def obtener(actividad_id: int, db: Session = Depends(get_db)):
    return ActividadService(db).obtener(actividad_id)


@router.delete("/{actividad_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(
    actividad_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    ActividadService(db).eliminar(actividad_id, usuario.id)
