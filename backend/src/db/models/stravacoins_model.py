from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from src.db.connection import Base


class RegistroDistanciaDiaria(Base):
    __tablename__ = "registro_distancia_diaria"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    fecha = Column(Date, default=date.today, nullable=False, index=True)
    distancia_total_metros = Column(Float, default=0.0, nullable=False)
    stravacoins_generados = Column(Integer, default=0, nullable=False)
    fuente_datos = Column(String(50), default="health_connect", nullable=False)
    ultima_sincronizacion = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint("usuario_id", "fecha", name="uq_usuario_fecha_distancia"),
    )

    usuario = relationship("Usuario", back_populates="registros_distancia")


class LoteStravaCoins(Base):
    __tablename__ = "lotes_stravacoins"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    cantidad_inicial = Column(Integer, nullable=False)
    cantidad_disponible = Column(Integer, nullable=False)
    fecha_obtencion = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    fecha_vencimiento = Column(DateTime, nullable=False, index=True)

    usuario = relationship("Usuario", back_populates="lotes_stravacoins")


class ComercioAdherido(Base):
    __tablename__ = "comercios_adheridos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(120), nullable=False)
    rubro = Column(String(60), nullable=False)
    direccion = Column(String(200), nullable=False)
    ciudad = Column(String(80), nullable=False)
    latitud = Column(Float, nullable=False)
    longitud = Column(Float, nullable=False)
    es_patrocinador = Column(Boolean, default=False, nullable=False)
    activo = Column(Boolean, default=True, nullable=False)

    recompensas = relationship(
        "RecompensaComercio",
        back_populates="comercio",
        cascade="all, delete-orphan",
    )
    canjes = relationship("CanjeStravaCoins", back_populates="comercio")


class RecompensaComercio(Base):
    __tablename__ = "recompensas_comercio"

    id = Column(Integer, primary_key=True, index=True)
    comercio_id = Column(
        Integer,
        ForeignKey("comercios_adheridos.id", ondelete="CASCADE"),
        nullable=False,
    )
    titulo = Column(String(120), nullable=False)
    descripcion = Column(String(300), nullable=True)
    costo_stravacoins = Column(Integer, nullable=False)
    cupo_diario_maximo = Column(Integer, default=10, nullable=False)
    activa = Column(Boolean, default=True, nullable=False)

    comercio = relationship("ComercioAdherido", back_populates="recompensas")
    canjes = relationship("CanjeStravaCoins", back_populates="recompensa")


class CanjeStravaCoins(Base):
    __tablename__ = "canjes_stravacoins"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    comercio_id = Column(
        Integer,
        ForeignKey("comercios_adheridos.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recompensa_id = Column(
        Integer,
        ForeignKey("recompensas_comercio.id", ondelete="CASCADE"),
        nullable=False,
    )
    stravacoins_gastados = Column(Integer, nullable=False)
    codigo_validacion_vivo = Column(String(20), unique=True, nullable=False)
    fecha_canje = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )
    expira_validacion_en = Column(DateTime, nullable=False)

    usuario = relationship("Usuario", back_populates="canjes_stravacoins")
    comercio = relationship("ComercioAdherido", back_populates="canjes")
    recompensa = relationship("RecompensaComercio", back_populates="canjes")
