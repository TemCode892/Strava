from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.db.models.actividad_model import Actividad
from src.db.models.usuario_model import Usuario
from src.repositories.social_repository import SocialRepository
from src.services.notificacion_service import NotificacionService


class SocialService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = SocialRepository(db)
        self.notificaciones = NotificacionService(db)

    def ids_seguidos(self, usuario_id: int):
        return self.repo.ids_seguidos(usuario_id)

    def ids_seguidores(self, usuario_id: int):
        return self.repo.ids_seguidores(usuario_id)

    def alternar_seguir(self, seguidor_id: int, seguido_id: int):
        if seguidor_id == seguido_id:
            raise HTTPException(status_code=400, detail="No puedes seguirte a ti mismo")
        destino = self.db.query(Usuario).filter(Usuario.id == seguido_id).first()
        if not destino:
            raise HTTPException(status_code=404, detail="Atleta no encontrado")
        relacion = self.repo.obtener_seguimiento(seguidor_id, seguido_id)
        if relacion:
            self.repo.dejar_seguir(relacion)
            return {"mensaje": "Dejaste de seguir al atleta", "siguiendo": False}
        self.repo.seguir(seguidor_id, seguido_id)
        origen = self.db.query(Usuario).filter(Usuario.id == seguidor_id).first()
        self.notificaciones.crear(
            seguido_id,
            seguidor_id,
            "nuevo_seguidor",
            f"{origen.nombre} {origen.apellido} comenzó a seguirte",
        )
        return {"mensaje": f"Ahora sigues a {destino.nombre}", "siguiendo": True}

    def alternar_kudo(self, usuario_id: int, actividad_id: int):
        actividad = self.db.query(Actividad).filter(Actividad.id == actividad_id).first()
        if not actividad:
            raise HTTPException(status_code=404, detail="Actividad no encontrada")
        kudo = self.repo.obtener_kudo(usuario_id, actividad_id)
        if kudo:
            self.repo.quitar_kudo(kudo)
            return {"mensaje": "Kudo eliminado", "kudo_activo": False}
        self.repo.dar_kudo(usuario_id, actividad_id)
        origen = self.db.query(Usuario).filter(Usuario.id == usuario_id).first()
        self.notificaciones.crear(
            actividad.usuario_id,
            usuario_id,
            "kudo",
            f"{origen.nombre} {origen.apellido} te dio Kudo en '{actividad.titulo}'",
            actividad.id,
        )
        return {"mensaje": "Kudo agregado", "kudo_activo": True}

    def comentar(self, usuario_id: int, actividad_id: int, contenido: str):
        actividad = self.db.query(Actividad).filter(Actividad.id == actividad_id).first()
        if not actividad:
            raise HTTPException(status_code=404, detail="Actividad no encontrada")
        comentario = self.repo.crear_comentario(usuario_id, actividad_id, contenido)
        origen = self.db.query(Usuario).filter(Usuario.id == usuario_id).first()
        self.notificaciones.crear(
            actividad.usuario_id,
            usuario_id,
            "comentario",
            f"{origen.nombre} comentó en '{actividad.titulo}': {contenido[:50]}",
            actividad.id,
        )
        return {
            "id": comentario.id,
            "usuario_id": comentario.usuario_id,
            "nombre_usuario": f"{origen.nombre} {origen.apellido}",
            "actividad_id": comentario.actividad_id,
            "contenido": comentario.contenido,
            "fecha_creacion": comentario.fecha_creacion,
        }

    def comentarios(self, actividad_id: int):
        resultado = []
        for comentario in self.repo.comentarios(actividad_id):
            autor = self.db.query(Usuario).filter(Usuario.id == comentario.usuario_id).first()
            resultado.append({
                "id": comentario.id,
                "usuario_id": comentario.usuario_id,
                "nombre_usuario": f"{autor.nombre} {autor.apellido}" if autor else "Atleta",
                "actividad_id": comentario.actividad_id,
                "contenido": comentario.contenido,
                "fecha_creacion": comentario.fecha_creacion,
            })
        return resultado
