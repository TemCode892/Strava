from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas import (
    ActualizarUsuario,
    RespuestaPerfilPublico,
    RespuestaUsuario,
    SolicitudCoincidenciasContactos,
)
from src.seguridad import obtener_usuario_actual
from src.services.actividad_service import ActividadService
from src.services.foto_service import eliminar_foto, guardar_foto
from src.services.usuario_service import UsuarioService

router = APIRouter(prefix="/api/usuarios", tags=["Usuarios"])


@router.post("/contactos/coincidencias", response_model=list[RespuestaPerfilPublico])
def coincidencias_contactos(
    datos: SolicitudCoincidenciasContactos,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return UsuarioService(db).coincidencias_contactos(usuario.id, [str(email) for email in datos.correos])


@router.get("/yo", response_model=RespuestaUsuario)
def mi_perfil(usuario: Usuario = Depends(obtener_usuario_actual)):
    return RespuestaUsuario.model_validate(usuario)


@router.patch("/yo", response_model=RespuestaUsuario)
def actualizar_perfil(
    datos: ActualizarUsuario,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return UsuarioService(db).actualizar(usuario, datos)


@router.post("/yo/foto", response_model=RespuestaUsuario)
async def subir_foto_perfil(
    file: UploadFile = File(...),
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    foto_url = await guardar_foto(file)
    foto_anterior = usuario.foto_url
    try:
        actualizado = UsuarioService(db).actualizar_foto(usuario, foto_url)
    except SQLAlchemyError:
        db.rollback()
        eliminar_foto(foto_url)
        raise
    eliminar_foto(foto_anterior)
    return actualizado


@router.get("/", response_model=list[RespuestaPerfilPublico])
def explorar(limite: int = 50, salto: int = 0, db: Session = Depends(get_db)):
    return UsuarioService(db).listar(limite, salto)


@router.get("/{usuario_id}", response_model=RespuestaPerfilPublico)
def perfil(usuario_id: int, db: Session = Depends(get_db)):
    return UsuarioService(db).obtener_perfil(usuario_id)


@router.get("/{usuario_id}/estadisticas")
def estadisticas(usuario_id: int, db: Session = Depends(get_db)):
    return ActividadService(db).estadisticas(usuario_id)
