from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from src.db.connection import Base


class Equipamiento(Base):
    __tablename__ = "equipamiento"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    tipo = Column(String(40), nullable=False)
    nombre = Column(String(100), nullable=False)
    marca = Column(String(80), nullable=False)
    modelo = Column(String(80), nullable=False)
    distancia_acumulada_metros = Column(Float, default=0.0, nullable=False)
    distancia_maxima_metros = Column(Float, default=800000.0, nullable=False)
    es_principal = Column(Boolean, default=False, nullable=False)
    retirado = Column(Boolean, default=False, nullable=False)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    usuario = relationship("Usuario", back_populates="equipamientos")
    actividades = relationship("Actividad", back_populates="equipamiento")
