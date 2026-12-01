from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.db.models.equipamiento_model import Equipamiento
from src.repositories.equipamiento_repository import EquipamientoRepository
from src.schemas.esquemas_strava import ActualizarEquipamiento, CrearEquipamiento


class EquipamientoService:
    def __init__(self, db: Session):
        self.repo = EquipamientoRepository(db)

    def crear(self, usuario_id: int, datos: CrearEquipamiento):
        equipo = Equipamiento(
            usuario_id=usuario_id,
            tipo=datos.tipo,
            nombre=datos.nombre,
            marca=datos.marca,
            modelo=datos.modelo,
            distancia_acumulada_metros=datos.distancia_inicial_km * 1000,
            distancia_maxima_metros=datos.distancia_maxima_km * 1000,
            es_principal=datos.es_principal,
        )
        if datos.es_principal:
            for existente in self.repo.listar_por_usuario(usuario_id):
                if existente.tipo == datos.tipo and existente.es_principal:
                    existente.es_principal = False
                    self.repo.guardar(existente)
        return self.repo.crear(equipo)

    def listar(self, usuario_id: int):
        return self.repo.listar_por_usuario(usuario_id)

    def actualizar(self, equipo_id: int, usuario_id: int, datos: ActualizarEquipamiento):
        equipo = self.repo.obtener_por_id(equipo_id)
        if not equipo or equipo.usuario_id != usuario_id:
            raise HTTPException(status_code=404, detail="Equipamiento no encontrado")
        cambios = datos.model_dump(exclude_unset=True)
        if "distancia_maxima_km" in cambios:
            equipo.distancia_maxima_metros = cambios.pop("distancia_maxima_km") * 1000
        for campo, valor in cambios.items():
            setattr(equipo, campo, valor)
        return self.repo.guardar(equipo)

    def eliminar(self, equipo_id: int, usuario_id: int):
        equipo = self.repo.obtener_por_id(equipo_id)
        if not equipo or equipo.usuario_id != usuario_id:
            raise HTTPException(status_code=404, detail="Equipamiento no encontrado")
        self.repo.eliminar(equipo)
