from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)

from src.db.connection import Base


class EventoComunidad(Base):
    __tablename__ = "eventos_comunidad"

    id = Column(Integer, primary_key=True)
    creador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    titulo = Column(String(120), nullable=False)
    descripcion = Column(String(1000), nullable=True)
    categoria = Column(String(20), default="club", nullable=False)
    tipo_deporte = Column(String(40), nullable=False)
    fecha_inicio = Column(DateTime, nullable=False)
    ubicacion = Column(String(200), nullable=False)
    ciudad = Column(String(80), nullable=True)
    latitud = Column(Float, nullable=True)
    longitud = Column(Float, nullable=True)
    distancia_metros = Column(Float, nullable=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    activo = Column(Boolean, default=True, nullable=False)


class InscripcionEvento(Base):
    __tablename__ = "inscripciones_evento"

    id = Column(Integer, primary_key=True)
    evento_id = Column(Integer, ForeignKey("eventos_comunidad.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    fecha_inscripcion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    __table_args__ = (
        UniqueConstraint("evento_id", "usuario_id", name="uq_evento_usuario"),
    )
