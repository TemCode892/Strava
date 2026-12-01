from sqlalchemy.orm import Session

from src.db.models.social_model import Comentario, Kudo, Seguidor


class SocialRepository:
    def __init__(self, db: Session):
        self.db = db

    def obtener_seguimiento(self, seguidor_id: int, seguido_id: int):
        return self.db.query(Seguidor).filter(
            Seguidor.seguidor_id == seguidor_id,
            Seguidor.seguido_id == seguido_id,
        ).first()

    def seguir(self, seguidor_id: int, seguido_id: int):
        relacion = Seguidor(seguidor_id=seguidor_id, seguido_id=seguido_id)
        self.db.add(relacion)
        self.db.commit()
        return relacion

    def dejar_seguir(self, relacion: Seguidor):
        self.db.delete(relacion)
        self.db.commit()

    def ids_seguidos(self, usuario_id: int):
        filas = self.db.query(Seguidor.seguido_id).filter(
            Seguidor.seguidor_id == usuario_id
        ).all()
        return [fila[0] for fila in filas]

    def ids_seguidores(self, usuario_id: int):
        filas = self.db.query(Seguidor.seguidor_id).filter(
            Seguidor.seguido_id == usuario_id
        ).all()
        return [fila[0] for fila in filas]

    def obtener_kudo(self, usuario_id: int, actividad_id: int):
        return self.db.query(Kudo).filter(
            Kudo.usuario_id == usuario_id,
            Kudo.actividad_id == actividad_id,
        ).first()

    def dar_kudo(self, usuario_id: int, actividad_id: int):
        kudo = Kudo(usuario_id=usuario_id, actividad_id=actividad_id)
        self.db.add(kudo)
        self.db.commit()

    def quitar_kudo(self, kudo: Kudo):
        self.db.delete(kudo)
        self.db.commit()

    def crear_comentario(self, usuario_id: int, actividad_id: int, contenido: str):
        comentario = Comentario(
            usuario_id=usuario_id,
            actividad_id=actividad_id,
            contenido=contenido,
        )
        self.db.add(comentario)
        self.db.commit()
        self.db.refresh(comentario)
        return comentario

    def comentarios(self, actividad_id: int):
        return self.db.query(Comentario).filter(
            Comentario.actividad_id == actividad_id
        ).order_by(Comentario.fecha_creacion.asc()).all()
