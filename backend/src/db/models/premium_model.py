from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint

from src.db.connection import Base


class PlanPremium(Base):
    __tablename__ = "planes_premium"

    id = Column(Integer, primary_key=True)
    proveedor = Column(String(30), nullable=False)
    precio_mensual_ars = Column(Float, nullable=False)
    dias_prueba = Column(Integer, nullable=False)
    id_plan_proveedor = Column(String(120), nullable=False, unique=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class SuscripcionPremium(Base):
    __tablename__ = "suscripciones_premium"

    id = Column(Integer, primary_key=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    proveedor = Column(String(30), nullable=False)
    id_suscripcion_proveedor = Column(String(120), nullable=False, unique=True)
    referencia_externa = Column(String(80), nullable=False, unique=True)
    url_checkout = Column(String(1000), nullable=False)
    estado = Column(String(30), default="pending", nullable=False)
    fecha_actualizacion_proveedor = Column(DateTime, nullable=True)
    fecha_creacion = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    __table_args__ = (
        UniqueConstraint("usuario_id", "proveedor", name="uq_suscripcion_usuario_proveedor"),
    )
