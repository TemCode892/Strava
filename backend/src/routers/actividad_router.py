from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas import CrearActividad, RespuestaActividad, RespuestaFoto
from src.seguridad import obtener_usuario_actual
from src.services.actividad_service import ActividadService

router = APIRouter(prefix="/api/actividades", tags=["Actividades"])
UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"
MAX_FOTO_BYTES = 10 * 1024 * 1024
TIPOS_FOTO = {
    "image/jpeg": (".jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
    "image/png": (".png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/webp": (
        ".webp",
        lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP",
    ),
}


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

    tipo_foto = TIPOS_FOTO.get(file.content_type or "")
    if tipo_foto is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Formato no permitido. Usa una imagen JPEG, PNG o WebP",
        )

    contenido = await file.read(MAX_FOTO_BYTES + 1)
    if not contenido:
        raise HTTPException(status_code=400, detail="El archivo está vacío")
    if len(contenido) > MAX_FOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="La imagen no puede superar los 10 MB",
        )

    extension, validar_firma = tipo_foto
    if not validar_firma(contenido):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="El contenido del archivo no coincide con su formato",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    nombre_archivo = f"{uuid4().hex}{extension}"
    destino = UPLOADS_DIR / nombre_archivo
    destino.write_bytes(contenido)
    foto_url = f"/uploads/{nombre_archivo}"
    foto_anterior = actividad.foto_url
    try:
        servicio.actualizar_foto(actividad_id, usuario.id, foto_url)
    except SQLAlchemyError:
        db.rollback()
        destino.unlink(missing_ok=True)
        raise

    if foto_anterior and foto_anterior.startswith("/uploads/"):
        nombre_anterior = foto_anterior.removeprefix("/uploads/")
        if nombre_anterior and Path(nombre_anterior).name == nombre_anterior:
            archivo_anterior = UPLOADS_DIR / nombre_anterior
            if archivo_anterior != destino:
                archivo_anterior.unlink(missing_ok=True)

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
