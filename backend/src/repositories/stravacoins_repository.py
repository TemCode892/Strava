from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from src.db.models.stravacoins_model import (
    CanjeStravaCoins,
    ComercioAdherido,
    LoteStravaCoins,
    RegistroDistanciaDiaria,
    RecompensaComercio,
)
from src.db.models.usuario_model import Usuario


def _inicio_del_dia(fecha: date | None = None) -> datetime:
    fecha = fecha or datetime.now(timezone.utc).date()
    return datetime.combine(fecha, time.min)


class RepositorioStravaCoins:
    def __init__(self, base_datos: Session):
        self.base_datos = base_datos

    def obtener_registro_diario(self, usuario_id: int, fecha: date):
        return (
            self.base_datos.query(RegistroDistanciaDiaria)
            .filter(
                RegistroDistanciaDiaria.usuario_id == usuario_id,
                RegistroDistanciaDiaria.fecha == fecha,
            )
            .with_for_update()
            .first()
        )

    def obtener_lotes_vigentes(self, usuario_id: int, bloquear: bool = False):
        ahora = datetime.now(timezone.utc).replace(tzinfo=None)
        consulta = (
            self.base_datos.query(LoteStravaCoins)
            .filter(
                LoteStravaCoins.usuario_id == usuario_id,
                LoteStravaCoins.cantidad_disponible > 0,
                LoteStravaCoins.fecha_vencimiento > ahora,
            )
            .order_by(LoteStravaCoins.fecha_vencimiento.asc(), LoteStravaCoins.id.asc())
        )
        if bloquear:
            consulta = consulta.with_for_update()
        return consulta.all()

    def contar_canjes_usuario_hoy(self, usuario_id: int) -> int:
        inicio = _inicio_del_dia()
        return (
            self.base_datos.query(CanjeStravaCoins)
            .filter(
                CanjeStravaCoins.usuario_id == usuario_id,
                CanjeStravaCoins.fecha_canje >= inicio,
                CanjeStravaCoins.fecha_canje < inicio + timedelta(days=1),
            )
            .count()
        )

    def obtener_ultimo_canje_en_comercio(self, usuario_id: int, comercio_id: int):
        return (
            self.base_datos.query(CanjeStravaCoins)
            .filter(
                CanjeStravaCoins.usuario_id == usuario_id,
                CanjeStravaCoins.comercio_id == comercio_id,
            )
            .order_by(CanjeStravaCoins.fecha_canje.desc())
            .first()
        )

    def listar_canjes_usuario(self, usuario_id: int, limite: int = 100):
        return (
            self.base_datos.query(CanjeStravaCoins)
            .filter(CanjeStravaCoins.usuario_id == usuario_id)
            .order_by(CanjeStravaCoins.fecha_canje.desc())
            .limit(limite)
            .all()
        )

    def contar_canjes_recompensa_hoy(self, recompensa_id: int) -> int:
        inicio = _inicio_del_dia()
        return (
            self.base_datos.query(CanjeStravaCoins)
            .filter(
                CanjeStravaCoins.recompensa_id == recompensa_id,
                CanjeStravaCoins.fecha_canje >= inicio,
                CanjeStravaCoins.fecha_canje < inicio + timedelta(days=1),
            )
            .count()
        )

    def obtener_recompensa_activa(self, recompensa_id: int):
        return (
            self.base_datos.query(RecompensaComercio)
            .join(ComercioAdherido)
            .filter(
                RecompensaComercio.id == recompensa_id,
                RecompensaComercio.activa.is_(True),
                ComercioAdherido.activo.is_(True),
            )
            .with_for_update()
            .first()
        )

    def ranking_semanal_distancia(self, limite: int = 20):
        hoy = datetime.now(timezone.utc).date()
        lunes_semana = hoy - timedelta(days=hoy.weekday())
        return (
            self.base_datos.query(
                Usuario.id,
                Usuario.nombre,
                Usuario.apellido,
                Usuario.ciudad,
                func.coalesce(
                    func.sum(RegistroDistanciaDiaria.distancia_total_metros),
                    0,
                ).label("total_metros"),
                func.coalesce(
                    func.sum(RegistroDistanciaDiaria.stravacoins_generados),
                    0,
                ).label("total_coins"),
            )
            .join(RegistroDistanciaDiaria, RegistroDistanciaDiaria.usuario_id == Usuario.id)
            .filter(RegistroDistanciaDiaria.fecha >= lunes_semana)
            .group_by(Usuario.id, Usuario.nombre, Usuario.apellido, Usuario.ciudad)
            .order_by(func.sum(RegistroDistanciaDiaria.distancia_total_metros).desc())
            .limit(limite)
            .all()
        )
