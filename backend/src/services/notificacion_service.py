from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.db.models.notificacion_model import Notificacion


class NotificacionService:
    def __init__(self, db: Session):
        self.db = db

    def crear(self, destino_id: int, origen_id: int, tipo: str, mensaje: str, actividad_id: int | None = None):
        if destino_id == origen_id:
            return None
        notificacion = Notificacion(
            usuario_destino_id=destino_id,
            usuario_origen_id=origen_id,
            tipo=tipo,
            mensaje=mensaje,
            actividad_id=actividad_id,
        )
        self.db.add(notificacion)
        self.db.commit()
        return notificacion

    def listar(self, usuario_id: int):
        return (
            self.db.query(Notificacion)
            .filter(Notificacion.usuario_destino_id == usuario_id)
            .order_by(Notificacion.fecha_creacion.desc())
            .limit(50)
            .all()
        )

    def marcar_leida(self, notificacion_id: int, usuario_id: int):
        notificacion = self.db.query(Notificacion).filter(
            Notificacion.id == notificacion_id,
            Notificacion.usuario_destino_id == usuario_id,
        ).first()
        if not notificacion:
            raise HTTPException(status_code=404, detail="Notificación no encontrada")
        notificacion.leida = True
        self.db.commit()
        self.db.refresh(notificacion)
        return notificacion

    def marcar_todas(self, usuario_id: int):
        self.db.query(Notificacion).filter(
            Notificacion.usuario_destino_id == usuario_id,
            Notificacion.leida.is_(False),
        ).update({"leida": True})
        self.db.commit()
        return {"mensaje": "Todas las notificaciones marcadas como leídas"}
