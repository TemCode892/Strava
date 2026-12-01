from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.premium import (
    CheckoutPremiumRespuesta,
    EstadoPremiumRespuesta,
    PlanPremiumRespuesta,
    SolicitudCheckoutPremium,
)
from src.seguridad import obtener_usuario_actual
from src.services.premium_service import PremiumService

router = APIRouter(prefix="/api/premium", tags=["Premium"])


@router.get("/plan", response_model=PlanPremiumRespuesta)
def plan(db: Session = Depends(get_db)):
    return PremiumService(db).plan()


@router.get("/estado", response_model=EstadoPremiumRespuesta)
def estado(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return PremiumService(db).estado(usuario)


@router.post("/checkout", response_model=CheckoutPremiumRespuesta)
def checkout(
    datos: SolicitudCheckoutPremium,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return PremiumService(db).iniciar_checkout(usuario, datos.proveedor)
