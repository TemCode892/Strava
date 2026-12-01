import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario

load_dotenv(dotenv_path=Path(__file__).resolve().parents[1] / ".env")

CLAVE_SECRETA = os.getenv("CLAVE_SECRETA_JWT")
if not CLAVE_SECRETA:
    if os.getenv("APP_ENV", "development").lower() == "production":
        raise RuntimeError("CLAVE_SECRETA_JWT es obligatoria en producción.")
    CLAVE_SECRETA = "strava-desarrollo-cambiar-en-produccion"

ALGORITMO = os.getenv("ALGORITMO_JWT", "HS256")
MINUTOS_EXPIRACION = int(os.getenv("MINUTOS_EXPIRACION_TOKEN", "1440"))
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/autenticacion/iniciar-sesion")


def hashear_contrasena(contrasena: str) -> str:
    return bcrypt.hashpw(
        contrasena.encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")


def verificar_contrasena(contrasena: str, hash_guardado: str) -> bool:
    return bcrypt.checkpw(
        contrasena.encode("utf-8"),
        hash_guardado.encode("utf-8"),
    )


def crear_token_acceso(datos: dict) -> str:
    contenido = datos.copy()
    contenido["exp"] = datetime.now(timezone.utc) + timedelta(
        minutes=MINUTOS_EXPIRACION
    )
    return jwt.encode(contenido, CLAVE_SECRETA, algorithm=ALGORITMO)


def obtener_usuario_actual(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Usuario:
    credenciales_invalidas = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudieron validar las credenciales",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, CLAVE_SECRETA, algorithms=[ALGORITMO])
        usuario_id = int(payload.get("sub"))
    except (jwt.PyJWTError, TypeError, ValueError):
        raise credenciales_invalidas

    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if usuario is None:
        raise credenciales_invalidas
    return usuario
