from sqlalchemy import Boolean, Column, Float, Integer, String
from sqlalchemy.orm import relationship

from src.db.connection import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    apellido = Column(String(100), nullable=False)
    correo = Column(String(150), unique=True, index=True, nullable=False)
    contrasena_hash = Column(String(255), nullable=False)
    edad = Column(Integer, nullable=False)
    ciudad = Column(String(100), nullable=True)
    biografia = Column(String(1000), nullable=True)
    foto_url = Column(String(500), nullable=True)
    peso_kg = Column(Float, nullable=True)
    es_administrador = Column(Boolean, default=False, nullable=False)

    actividades = relationship("Actividad", back_populates="usuario", cascade="all, delete-orphan")
    equipamientos = relationship("Equipamiento", back_populates="usuario", cascade="all, delete-orphan")
    kudos = relationship("Kudo", back_populates="usuario", cascade="all, delete-orphan")
    comentarios = relationship("Comentario", back_populates="usuario", cascade="all, delete-orphan")
    segmentos_creados = relationship("Segmento", back_populates="creador", cascade="all, delete-orphan")
    esfuerzos_segmento = relationship("EsfuerzoSegmento", back_populates="usuario", cascade="all, delete-orphan")
    notificaciones_recibidas = relationship(
        "Notificacion",
        foreign_keys="Notificacion.usuario_destino_id",
        back_populates="usuario_destino",
        cascade="all, delete-orphan",
    )
    clubes_creados = relationship(
        "Club",
        foreign_keys="Club.creador_id",
        back_populates="propietario",
        cascade="all, delete-orphan",
    )
    membresias_club = relationship(
        "MiembroClub",
        back_populates="usuario",
        cascade="all, delete-orphan",
    )
    retos_inscritos = relationship(
        "ParticipacionReto",
        back_populates="usuario",
        cascade="all, delete-orphan",
    )
    rutas_planificadas = relationship(
        "RutaPlanificada",
        back_populates="creador",
        cascade="all, delete-orphan",
    )
    registros_distancia = relationship(
        "RegistroDistanciaDiaria",
        back_populates="usuario",
        cascade="all, delete-orphan",
    )
    lotes_stravacoins = relationship(
        "LoteStravaCoins",
        back_populates="usuario",
        cascade="all, delete-orphan",
    )
    canjes_stravacoins = relationship(
        "CanjeStravaCoins",
        back_populates="usuario",
        cascade="all, delete-orphan",
    )
