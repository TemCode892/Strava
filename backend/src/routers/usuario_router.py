from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas import ActualizarUsuario, RespuestaPerfilPublico, RespuestaUsuario
from src.seguridad import obtener_usuario_actual
from src.services.actividad_service import ActividadService
from src.services.usuario_service import UsuarioService

router = APIRouter(prefix="/api/usuarios", tags=["Usuarios"])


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


@router.get("/", response_model=list[RespuestaPerfilPublico])
def explorar(limite: int = 50, salto: int = 0, db: Session = Depends(get_db)):
    return UsuarioService(db).listar(limite, salto)


@router.get("/{usuario_id}", response_model=RespuestaPerfilPublico)
def perfil(usuario_id: int, db: Session = Depends(get_db)):
    return UsuarioService(db).obtener_perfil(usuario_id)


@router.get("/{usuario_id}/estadisticas")
def estadisticas(usuario_id: int, db: Session = Depends(get_db)):
    return ActividadService(db).estadisticas(usuario_id)
