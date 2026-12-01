from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from src.db.connection import get_db
from src.db.models.usuario_model import Usuario
from src.schemas.esquema_stravacoins import (
    BilleteraStravaCoinsEsquema,
    ComprobanteCanjeEsquema,
    CrearComercioEsquema,
    CrearRecompensaEsquema,
    FilaRankingDistanciaEsquema,
    RespuestaComercioEsquema,
    RespuestaSincronizacionDistancia,
    SincronizarDistanciaEsquema,
    SolicitarCanjePresencialEsquema,
)
from src.seguridad import obtener_usuario_actual
from src.services.stravacoins_service import ServicioStravaCoins

router = APIRouter(prefix="/api/stravacoins", tags=["StravaCoins"])


@router.post(
    "/sincronizar-distancia",
    response_model=RespuestaSincronizacionDistancia,
)
def sincronizar_distancia(
    datos: SincronizarDistanciaEsquema,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).sincronizar_distancia(usuario.id, datos)


@router.get("/billetera", response_model=BilleteraStravaCoinsEsquema)
def obtener_billetera(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).obtener_billetera(usuario.id)


@router.get(
    "/canjes",
    response_model=list[ComprobanteCanjeEsquema],
)
def listar_canjes(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).listar_canjes_usuario(usuario.id)


@router.post("/comercios", status_code=status.HTTP_201_CREATED)
def crear_comercio(
    datos: CrearComercioEsquema,
    _: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).crear_comercio(datos)


@router.post(
    "/comercios/{comercio_id}/recompensas",
    status_code=status.HTTP_201_CREATED,
)
def crear_recompensa(
    comercio_id: int,
    datos: CrearRecompensaEsquema,
    _: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).agregar_recompensa(comercio_id, datos)


@router.get(
    "/catalogo-comercios",
    response_model=list[RespuestaComercioEsquema],
)
def catalogo_comercios(
    lat: float | None = None,
    lon: float | None = None,
    ciudad: str | None = None,
    _: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).explorar_comercios_y_catalogo(
        lat=lat,
        lon=lon,
        ciudad=ciudad,
    )


@router.post(
    "/canjear",
    response_model=ComprobanteCanjeEsquema,
    status_code=status.HTTP_201_CREATED,
)
def canjear(
    datos: SolicitarCanjePresencialEsquema,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).realizar_canje_presencial(usuario.id, datos)


@router.get(
    "/ranking-semanal",
    response_model=list[FilaRankingDistanciaEsquema],
)
def ranking_semanal(
    _: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(get_db),
):
    return ServicioStravaCoins(db).obtener_ranking_semanal()
