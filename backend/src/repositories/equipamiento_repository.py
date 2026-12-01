from sqlalchemy.orm import Session

from src.db.models.equipamiento_model import Equipamiento


class EquipamientoRepository:
    def __init__(self, db: Session):
        self.db = db

    def crear(self, equipo: Equipamiento):
        self.db.add(equipo)
        self.db.commit()
        self.db.refresh(equipo)
        return equipo

    def obtener_por_id(self, equipo_id: int):
        return self.db.query(Equipamiento).filter(Equipamiento.id == equipo_id).first()

    def listar_por_usuario(self, usuario_id: int):
        return (
            self.db.query(Equipamiento)
            .filter(Equipamiento.usuario_id == usuario_id)
            .order_by(Equipamiento.retirado.asc(), Equipamiento.es_principal.desc())
            .all()
        )

    def guardar(self, equipo: Equipamiento):
        self.db.commit()
        self.db.refresh(equipo)
        return equipo

    def eliminar(self, equipo: Equipamiento):
        self.db.delete(equipo)
        self.db.commit()
