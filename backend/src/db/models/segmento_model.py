from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from src.db.connection import Base


class Segmento(Base):
    __tablename__ = "segmentos"

    id = Column(Integer, primary_key=True)
    creador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(120), nullable=False)
    ciudad = Column(String(80), nullable=True)
    tipo_deporte = Column(String(40), nullable=False)
    distancia_metros = Column(Float, nullable=False)
    desnivel_positivo_metros = Column(Float, default=0.0, nullable=False)
    pendiente_promedio_porcentaje = Column(Float, default=0.0, nullable=False)
    lat_inicio = Column(Float, nullable=False)
    lon_inicio = Column(Float, nullable=False)
    lat_fin = Column(Float, nullable=False)
    lon_fin = Column(Float, nullable=False)
    trazado_gps = Column(JSON, nullable=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    creador = relationship("Usuario", back_populates="segmentos_creados")
    esfuerzos = relationship("EsfuerzoSegmento", back_populates="segmento", cascade="all, delete-orphan")


class EsfuerzoSegmento(Base):
    __tablename__ = "esfuerzos_segmento"

    id = Column(Integer, primary_key=True)
    segmento_id = Column(Integer, ForeignKey("segmentos.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    actividad_id = Column(Integer, ForeignKey("actividades.id", ondelete="CASCADE"), nullable=True)
    tiempo_segundos = Column(Integer, nullable=False)
    velocidad_promedio_kmh = Column(Float, nullable=False)
    ritmo_promedio_min_km = Column(Float, nullable=True)
    validado_gps = Column(Boolean, default=False, nullable=False)
    fecha_esfuerzo = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    segmento = relationship("Segmento", back_populates="esfuerzos")
    usuario = relationship("Usuario", back_populates="esfuerzos_segmento")
