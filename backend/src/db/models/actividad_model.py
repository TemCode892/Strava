from datetime import datetime, timezone

from sqlalchemy import JSON, Column, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from src.db.connection import Base


class Actividad(Base):
    __tablename__ = "actividades"
    __table_args__ = (
        UniqueConstraint(
            "usuario_id",
            "fuente_externa",
            "id_externo",
            name="uq_actividad_fuente_externa",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    equipamiento_id = Column(Integer, ForeignKey("equipamiento.id", ondelete="SET NULL"), nullable=True)
    titulo = Column(String(150), nullable=False)
    descripcion = Column(String(1000), nullable=True)
    tipo_deporte = Column(String(40), nullable=False)
    distancia_metros = Column(Float, nullable=False)
    duracion_segundos = Column(Integer, nullable=False)
    desnivel_positivo_metros = Column(Float, default=0.0, nullable=False)
    calorias = Column(Integer, nullable=True)
    ritmo_promedio_min_km = Column(Float, nullable=True)
    velocidad_promedio_kmh = Column(Float, nullable=True)
    ruta_gps = Column(JSON, nullable=True)
    foto_url = Column(String(500), nullable=True)
    fuente_externa = Column(String(32), nullable=True)
    id_externo = Column(String(200), nullable=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    usuario = relationship("Usuario", back_populates="actividades")
    equipamiento = relationship("Equipamiento", back_populates="actividades")
    kudos = relationship("Kudo", back_populates="actividad", cascade="all, delete-orphan")
    comentarios = relationship("Comentario", back_populates="actividad", cascade="all, delete-orphan")
