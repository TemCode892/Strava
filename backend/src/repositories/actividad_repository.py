from sqlalchemy.orm import Session

from src.db.models.actividad_model import Actividad


class ActividadRepository:
    def __init__(self, db: Session):
        self.db = db

    def crear(self, actividad: Actividad) -> Actividad:
        self.db.add(actividad)
        self.db.commit()
        self.db.refresh(actividad)
        return actividad

    def obtener_por_id(self, actividad_id: int):
        return self.db.query(Actividad).filter(Actividad.id == actividad_id).first()

    def listar_por_usuario(self, usuario_id: int, limite: int = 100, salto: int = 0):
        return (
            self.db.query(Actividad)
            .filter(Actividad.usuario_id == usuario_id)
            .order_by(Actividad.fecha_creacion.desc())
            .offset(salto)
            .limit(limite)
            .all()
        )

    def listar_feed(self, ids_usuarios: list[int], limite: int, salto: int):
        return (
            self.db.query(Actividad)
            .filter(Actividad.usuario_id.in_(ids_usuarios))
            .order_by(Actividad.fecha_creacion.desc())
            .offset(salto)
            .limit(limite)
            .all()
        )

    def eliminar(self, actividad: Actividad):
        self.db.delete(actividad)
        self.db.commit()
