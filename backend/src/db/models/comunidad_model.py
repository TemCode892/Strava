from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, Column, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from src.db.connection import Base


class Club(Base):
    __tablename__ = "clubes"

    id = Column(Integer, primary_key=True)
    creador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(120), unique=True, nullable=False)
    descripcion = Column(String(1000), nullable=True)
    ciudad = Column(String(80), nullable=True)
    tipo_deporte = Column(String(40), nullable=False)
    privado = Column(Boolean, default=False, nullable=False)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    propietario = relationship(
        "Usuario",
        foreign_keys=[creador_id],
        back_populates="clubes_creados",
    )
    miembros = relationship("MiembroClub", back_populates="club", cascade="all, delete-orphan")


class MiembroClub(Base):
    __tablename__ = "miembros_club"

    id = Column(Integer, primary_key=True)
    club_id = Column(Integer, ForeignKey("clubes.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    rol = Column(String(20), default="miembro", nullable=False)
    fecha_union = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    club = relationship("Club", back_populates="miembros")
    usuario = relationship("Usuario", back_populates="membresias_club")
    __table_args__ = (UniqueConstraint("club_id", "usuario_id", name="uq_club_usuario"),)


class Reto(Base):
    __tablename__ = "retos"

    id = Column(Integer, primary_key=True)
    creador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(120), nullable=False)
    descripcion = Column(String(1000), nullable=True)
    tipo_objetivo = Column(String(40), nullable=False)
    meta_valor = Column(Float, nullable=False)
    tipo_deporte = Column(String(40), nullable=True)
    fecha_inicio = Column(DateTime, nullable=False)
    fecha_fin = Column(DateTime, nullable=False)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    participaciones = relationship("ParticipacionReto", back_populates="reto", cascade="all, delete-orphan")


class ParticipacionReto(Base):
    __tablename__ = "participaciones_reto"

    id = Column(Integer, primary_key=True)
    reto_id = Column(Integer, ForeignKey("retos.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    progreso = Column(Float, default=0.0, nullable=False)
    completado = Column(Boolean, default=False, nullable=False)
    fecha_inscripcion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    reto = relationship("Reto", back_populates="participaciones")
    usuario = relationship("Usuario", back_populates="retos_inscritos")
    __table_args__ = (UniqueConstraint("reto_id", "usuario_id", name="uq_reto_usuario"),)


class RutaPlanificada(Base):
    __tablename__ = "rutas_planificadas"

    id = Column(Integer, primary_key=True)
    creador_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(120), nullable=False)
    descripcion = Column(String(1000), nullable=True)
    ciudad = Column(String(80), nullable=True)
    tipo_deporte = Column(String(40), nullable=False)
    distancia_metros = Column(Float, nullable=False)
    desnivel_positivo_metros = Column(Float, default=0.0, nullable=False)
    dificultad = Column(String(20), default="media", nullable=False)
    trazado_gps = Column(JSON, nullable=True)
    publica = Column(Boolean, default=True, nullable=False)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    creador = relationship("Usuario", back_populates="rutas_planificadas")


class RutaGuardada(Base):
    __tablename__ = "rutas_guardadas"

    id = Column(Integer, primary_key=True)
    ruta_id = Column(Integer, ForeignKey("rutas_planificadas.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)

    __table_args__ = (
        UniqueConstraint("ruta_id", "usuario_id", name="uq_ruta_guardada_usuario"),
    )
