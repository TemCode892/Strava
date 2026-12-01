from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import (
    ActualizarEquipamiento,
    CrearEquipamiento,
    RespuestaEquipamiento,
)
from src.seguridad import obtener_usuario_actual
from src.services.equipamiento_service import EquipamientoService

router = APIRouter(prefix="/api/equipamiento", tags=["Equipamiento"])


@router.post("/", response_model=RespuestaEquipamiento, status_code=status.HTTP_201_CREATED)
def crear(datos: CrearEquipamiento, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return EquipamientoService(db).crear(usuario.id, datos)


@router.get("/", response_model=list[RespuestaEquipamiento])
def listar(usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return EquipamientoService(db).listar(usuario.id)


@router.patch("/{equipo_id}", response_model=RespuestaEquipamiento)
def actualizar(equipo_id: int, datos: ActualizarEquipamiento, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    return EquipamientoService(db).actualizar(equipo_id, usuario.id, datos)


@router.delete("/{equipo_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(equipo_id: int, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(get_db)):
    EquipamientoService(db).eliminar(equipo_id, usuario.id)
