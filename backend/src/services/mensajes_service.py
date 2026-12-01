from fastapi import HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from src.db.models.mensaje_model import MensajeDirecto
from src.db.models.social_model import Seguidor
from src.db.models.usuario_model import Usuario
from src.schemas.esquemas_strava import CrearMensaje
from src.services.notificacion_service import NotificacionService


class MensajesService:
    def __init__(self, db: Session):
        self.db = db

    def listar_conversaciones(self, usuario_id: int):
        mensajes = (
            self.db.query(MensajeDirecto)
            .filter(
                or_(
                    MensajeDirecto.remitente_id == usuario_id,
                    MensajeDirecto.destinatario_id == usuario_id,
                )
            )
            .order_by(MensajeDirecto.id.desc())
            .limit(2000)
            .all()
        )
        ultimos: dict[int, MensajeDirecto] = {}
        no_leidos: dict[int, int] = {}
        for mensaje in mensajes:
            interlocutor_id = (
                mensaje.destinatario_id
                if mensaje.remitente_id == usuario_id
                else mensaje.remitente_id
            )
            ultimos.setdefault(interlocutor_id, mensaje)
            if mensaje.destinatario_id == usuario_id and not mensaje.leido:
                no_leidos[interlocutor_id] = no_leidos.get(interlocutor_id, 0) + 1

        usuarios = {
            usuario.id: usuario
            for usuario in self.db.query(Usuario)
            .filter(Usuario.id.in_(ultimos.keys()))
            .all()
        } if ultimos else {}
        resultado = []
        for interlocutor_id, ultimo in ultimos.items():
            interlocutor = usuarios.get(interlocutor_id)
            if interlocutor is None:
                continue
            resultado.append({
                "interlocutor_id": interlocutor.id,
                "nombre_interlocutor": interlocutor.nombre,
                "apellido_interlocutor": interlocutor.apellido,
                "ultimo_mensaje": ultimo.contenido,
                "ultimo_mensaje_fecha": ultimo.fecha_creacion,
                "no_leidos": no_leidos.get(interlocutor_id, 0),
            })
        return resultado

    def obtener_conversacion(self, usuario_id: int, interlocutor_id: int):
        self._validar_interlocutor(usuario_id, interlocutor_id)
        mensajes = (
            self.db.query(MensajeDirecto)
            .filter(
                or_(
                    (MensajeDirecto.remitente_id == usuario_id)
                    & (MensajeDirecto.destinatario_id == interlocutor_id),
                    (MensajeDirecto.remitente_id == interlocutor_id)
                    & (MensajeDirecto.destinatario_id == usuario_id),
                )
            )
            .order_by(MensajeDirecto.id.desc())
            .limit(200)
            .all()
        )
        for mensaje in mensajes:
            if mensaje.destinatario_id == usuario_id:
                mensaje.leido = True
        if mensajes:
            self.db.commit()
        return list(reversed(mensajes))

    def enviar(self, usuario_id: int, destinatario_id: int, datos: CrearMensaje):
        self._validar_interlocutor(usuario_id, destinatario_id)
        existe_conversacion = (
            self.db.query(MensajeDirecto.id)
            .filter(
                or_(
                    (MensajeDirecto.remitente_id == usuario_id)
                    & (MensajeDirecto.destinatario_id == destinatario_id),
                    (MensajeDirecto.remitente_id == destinatario_id)
                    & (MensajeDirecto.destinatario_id == usuario_id),
                )
            )
            .first()
        )
        sigue = self.db.query(Seguidor.id).filter(
            Seguidor.seguidor_id == usuario_id,
            Seguidor.seguido_id == destinatario_id,
        ).first()
        if not existe_conversacion and not sigue:
            raise HTTPException(
                status_code=403,
                detail="Sigue a esta persona antes de iniciar una conversación.",
            )

        mensaje = MensajeDirecto(
            remitente_id=usuario_id,
            destinatario_id=destinatario_id,
            contenido=datos.contenido.strip(),
        )
        self.db.add(mensaje)
        self.db.commit()
        self.db.refresh(mensaje)
        remitente = self.db.query(Usuario).filter(Usuario.id == usuario_id).first()
        NotificacionService(self.db).crear(
            destinatario_id,
            usuario_id,
            "mensaje",
            f"{remitente.nombre if remitente else 'Un atleta'} te envió un mensaje",
        )
        return mensaje

    def _validar_interlocutor(self, usuario_id: int, interlocutor_id: int):
        if interlocutor_id == usuario_id:
            raise HTTPException(status_code=400, detail="No puedes enviarte mensajes a ti mismo.")
        interlocutor = self.db.query(Usuario).filter(Usuario.id == interlocutor_id).first()
        if interlocutor is None:
            raise HTTPException(status_code=404, detail="Atleta no encontrado.")
        return interlocutor
