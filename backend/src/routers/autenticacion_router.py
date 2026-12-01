from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.schemas.esquemas import CrearUsuario, RespuestaToken, RespuestaUsuario
from src.services.usuario_service import UsuarioService

router = APIRouter(prefix="/api/autenticacion", tags=["Autenticación"])


@router.post("/registro", response_model=RespuestaUsuario, status_code=status.HTTP_201_CREATED)
def registrar(datos: CrearUsuario, db: Session = Depends(get_db)):
    return UsuarioService(db).registrar(datos)


@router.post("/iniciar-sesion", response_model=RespuestaToken)
def iniciar_sesion(
    formulario: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    return UsuarioService(db).iniciar_sesion(
        formulario.username,
        formulario.password,
    )
