from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.db.models.evento_model import EventoComunidad, InscripcionEvento
from src.schemas.esquemas_strava import CrearEvento


class EventosService:
    def __init__(self, db: Session):
        self.db = db

    def listar(self):
        eventos = (
            self.db.query(EventoComunidad)
            .filter(EventoComunidad.activo.is_(True))
            .order_by(EventoComunidad.fecha_inicio.asc())
            .limit(200)
            .all()
        )
        return [self._respuesta(evento) for evento in eventos]

    def crear(self, usuario_id: int, datos: CrearEvento):
        evento = EventoComunidad(creador_id=usuario_id, **datos.model_dump())
        self.db.add(evento)
        self.db.commit()
        self.db.refresh(evento)
        return self._respuesta(evento)

    def ids_inscritos(self, usuario_id: int):
        return [
            fila[0]
            for fila in self.db.query(InscripcionEvento.evento_id)
            .filter(InscripcionEvento.usuario_id == usuario_id)
            .all()
        ]

    def alternar_inscripcion(self, evento_id: int, usuario_id: int):
        evento = self.db.query(EventoComunidad).filter(
            EventoComunidad.id == evento_id,
            EventoComunidad.activo.is_(True),
        ).first()
        if evento is None:
            raise HTTPException(status_code=404, detail="Evento no encontrado.")
        inscripcion = self.db.query(InscripcionEvento).filter(
            InscripcionEvento.evento_id == evento_id,
            InscripcionEvento.usuario_id == usuario_id,
        ).first()
        if inscripcion:
            self.db.delete(inscripcion)
            inscrito = False
        else:
            self.db.add(InscripcionEvento(evento_id=evento_id, usuario_id=usuario_id))
            inscrito = True
        self.db.commit()
        return {"evento_id": evento_id, "inscrito": inscrito}

    def _respuesta(self, evento: EventoComunidad):
        return {
            "id": evento.id,
            "creador_id": evento.creador_id,
            "titulo": evento.titulo,
            "descripcion": evento.descripcion,
            "categoria": evento.categoria,
            "tipo_deporte": evento.tipo_deporte,
            "fecha_inicio": evento.fecha_inicio,
            "ubicacion": evento.ubicacion,
            "ciudad": evento.ciudad,
            "latitud": evento.latitud,
            "longitud": evento.longitud,
            "distancia_metros": evento.distancia_metros,
            "total_participantes": self.db.query(InscripcionEvento.id)
            .filter(InscripcionEvento.evento_id == evento.id)
            .count(),
        }
