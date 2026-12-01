import math
import secrets
from datetime import datetime, time, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from src.db.models.stravacoins_model import (
    CanjeStravaCoins,
    ComercioAdherido,
    LoteStravaCoins,
    RegistroDistanciaDiaria,
    RecompensaComercio,
)
from src.db.models.actividad_model import Actividad
from src.repositories.stravacoins_repository import RepositorioStravaCoins
from src.schemas.esquema_stravacoins import (
    BilleteraStravaCoinsEsquema,
    ComprobanteCanjeEsquema,
    CrearComercioEsquema,
    CrearRecompensaEsquema,
    FilaRankingDistanciaEsquema,
    LoteStravaCoinsEsquema,
    RespuestaComercioEsquema,
    RespuestaRecompensaEsquema,
    RespuestaSincronizacionDistancia,
    SincronizarDistanciaEsquema,
    SolicitarCanjePresencialEsquema,
)


def calcular_distancia_metros(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
) -> float:
    radio_tierra = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    valor = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi1)
        * math.cos(phi2)
        * math.sin(delta_lambda / 2) ** 2
    )
    valor = min(1.0, max(0.0, valor))
    return radio_tierra * 2 * math.atan2(math.sqrt(valor), math.sqrt(1 - valor))


class ServicioStravaCoins:
    METROS_POR_MONEDA = 5000.0
    DIAS_VIGENCIA = 60
    COOLDOWN_COMERCIO_DIAS = 15
    RADIO_CANJE_PRESENCIAL_METROS = 150.0

    def __init__(self, base_datos: Session):
        self.base_datos = base_datos
        self.repo = RepositorioStravaCoins(base_datos)

    @staticmethod
    def _distancia_validada_actividad(actividad: Actividad) -> float:
        if actividad.fuente_externa == "health_connect":
            duracion = actividad.duracion_segundos
            distancia = actividad.distancia_metros
        else:
            ruta = actividad.ruta_gps or []
            if len(ruta) < 2 or any(punto.get("elapsed_seconds") is None for punto in ruta):
                return 0.0
            tiempos = [punto["elapsed_seconds"] for punto in ruta]
            if any(siguiente < anterior for anterior, siguiente in zip(tiempos, tiempos[1:])):
                return 0.0
            duracion = ruta[-1]["elapsed_seconds"] - ruta[0]["elapsed_seconds"]
            distancia = 0.0
            for anterior, siguiente in zip(ruta, ruta[1:]):
                tramo = calcular_distancia_metros(
                    anterior["lat"],
                    anterior["lon"],
                    siguiente["lat"],
                    siguiente["lon"],
                )
                if 1 <= tramo < 100:
                    distancia += tramo

        if duracion <= 0 or distancia <= 0 or distancia / duracion * 3.6 > 120:
            return 0.0
        return distancia

    def sincronizar_distancia(
        self,
        usuario_id: int,
        datos: SincronizarDistanciaEsquema,
    ) -> RespuestaSincronizacionDistancia:
        hoy = datetime.now(timezone.utc).date()
        ahora = datetime.now(timezone.utc).replace(tzinfo=None)
        inicio_dia = datetime.combine(hoy, time.min)
        fin_dia = inicio_dia + timedelta(days=1)
        actividades = (
            self.base_datos.query(Actividad)
            .filter(
                Actividad.usuario_id == usuario_id,
                Actividad.fecha_creacion >= inicio_dia,
                Actividad.fecha_creacion < fin_dia,
            )
            .all()
        )
        distancia_verificada = sum(
            self._distancia_validada_actividad(actividad)
            for actividad in actividades
        )
        registro = self.repo.obtener_registro_diario(usuario_id, hoy)
        if registro:
            distancia_verificada = max(
                distancia_verificada,
                registro.distancia_total_metros,
            )

        monedas_totales = int(distancia_verificada // self.METROS_POR_MONEDA)
        if registro is None:
            registro = RegistroDistanciaDiaria(
                usuario_id=usuario_id,
                fecha=hoy,
                distancia_total_metros=distancia_verificada,
                stravacoins_generados=monedas_totales,
                fuente_datos=(
                    "health_connect"
                    if actividades and all(item.fuente_externa == "health_connect" for item in actividades)
                    else "strava_actividad"
                ),
                ultima_sincronizacion=ahora,
            )
            self.base_datos.add(registro)
            monedas_nuevas = monedas_totales
        else:
            monedas_nuevas = max(0, monedas_totales - registro.stravacoins_generados)
            registro.distancia_total_metros = distancia_verificada
            registro.stravacoins_generados = monedas_totales
            registro.fuente_datos = (
                "health_connect"
                if actividades and all(item.fuente_externa == "health_connect" for item in actividades)
                else "strava_actividad"
            )
            registro.ultima_sincronizacion = ahora

        if monedas_nuevas:
            self.base_datos.add(
                LoteStravaCoins(
                    usuario_id=usuario_id,
                    cantidad_inicial=monedas_nuevas,
                    cantidad_disponible=monedas_nuevas,
                    fecha_obtencion=ahora,
                    fecha_vencimiento=ahora + timedelta(days=self.DIAS_VIGENCIA),
                )
            )

        self.base_datos.commit()
        lotes = self.repo.obtener_lotes_vigentes(usuario_id)
        saldo = sum(lote.cantidad_disponible for lote in lotes)
        return RespuestaSincronizacionDistancia(
            fecha=hoy,
            distancia_total_km_hoy=round(distancia_verificada / 1000, 2),
            stravacoins_ganados_hoy=monedas_totales,
            stravacoins_acreditados_ahora=monedas_nuevas,
            saldo_total_disponible=saldo,
        )

    def obtener_billetera(self, usuario_id: int) -> BilleteraStravaCoinsEsquema:
        lotes = self.repo.obtener_lotes_vigentes(usuario_id)
        ahora = datetime.now(timezone.utc).replace(tzinfo=None)
        vence_en_7_dias = ahora + timedelta(days=7)
        return BilleteraStravaCoinsEsquema(
            usuario_id=usuario_id,
            saldo_disponible=sum(lote.cantidad_disponible for lote in lotes),
            stravacoins_proximos_a_vencer_7_dias=sum(
                lote.cantidad_disponible
                for lote in lotes
                if lote.fecha_vencimiento <= vence_en_7_dias
            ),
            puede_canjear_hoy=self.repo.contar_canjes_usuario_hoy(usuario_id) == 0,
            lotes_activos=[
                LoteStravaCoinsEsquema.model_validate(lote)
                for lote in lotes
            ],
        )

    def crear_comercio(self, datos: CrearComercioEsquema) -> ComercioAdherido:
        comercio = ComercioAdherido(**datos.model_dump())
        self.base_datos.add(comercio)
        self.base_datos.commit()
        self.base_datos.refresh(comercio)
        return comercio

    def agregar_recompensa(
        self,
        comercio_id: int,
        datos: CrearRecompensaEsquema,
    ) -> RecompensaComercio:
        comercio = (
            self.base_datos.query(ComercioAdherido)
            .filter(
                ComercioAdherido.id == comercio_id,
                ComercioAdherido.activo.is_(True),
            )
            .first()
        )
        if not comercio:
            raise HTTPException(status_code=404, detail="Comercio no encontrado")

        recompensa = RecompensaComercio(
            comercio_id=comercio_id,
            **datos.model_dump(),
        )
        self.base_datos.add(recompensa)
        self.base_datos.commit()
        self.base_datos.refresh(recompensa)
        return recompensa

    def explorar_comercios_y_catalogo(
        self,
        lat: Optional[float] = None,
        lon: Optional[float] = None,
        ciudad: Optional[str] = None,
    ) -> list[RespuestaComercioEsquema]:
        if (lat is None) != (lon is None):
            raise HTTPException(
                status_code=422,
                detail="Debes enviar latitud y longitud juntas",
            )

        consulta = self.base_datos.query(ComercioAdherido).filter(
            ComercioAdherido.activo.is_(True)
        )
        if ciudad:
            consulta = consulta.filter(ComercioAdherido.ciudad.ilike(f"%{ciudad.strip()}%"))

        resultado = []
        for comercio in consulta.all():
            distancia = None
            if lat is not None and lon is not None:
                distancia = round(
                    calcular_distancia_metros(
                        lat,
                        lon,
                        comercio.latitud,
                        comercio.longitud,
                    ),
                    1,
                )

            recompensas = []
            for recompensa in comercio.recompensas:
                if not recompensa.activa:
                    continue
                usados = self.repo.contar_canjes_recompensa_hoy(recompensa.id)
                recompensas.append(
                    RespuestaRecompensaEsquema(
                        id=recompensa.id,
                        comercio_id=recompensa.comercio_id,
                        titulo=recompensa.titulo,
                        descripcion=recompensa.descripcion,
                        costo_stravacoins=recompensa.costo_stravacoins,
                        cupo_diario_maximo=recompensa.cupo_diario_maximo,
                        cupo_restante_hoy=max(
                            0,
                            recompensa.cupo_diario_maximo - usados,
                        ),
                    )
                )

            resultado.append(
                RespuestaComercioEsquema(
                    id=comercio.id,
                    nombre=comercio.nombre,
                    rubro=comercio.rubro,
                    direccion=comercio.direccion,
                    ciudad=comercio.ciudad,
                    latitud=comercio.latitud,
                    longitud=comercio.longitud,
                    es_patrocinador=comercio.es_patrocinador,
                    distancia_usuario_metros=distancia,
                    recompensas=recompensas,
                )
            )

        if lat is not None and lon is not None:
            resultado.sort(
                key=lambda comercio: comercio.distancia_usuario_metros or 0
            )
        return resultado

    def realizar_canje_presencial(
        self,
        usuario_id: int,
        datos: SolicitarCanjePresencialEsquema,
    ) -> ComprobanteCanjeEsquema:
        recompensa = self.repo.obtener_recompensa_activa(datos.recompensa_id)
        if not recompensa:
            raise HTTPException(status_code=404, detail="Recompensa no disponible")
        comercio = recompensa.comercio

        distancia = calcular_distancia_metros(
            datos.latitud_usuario,
            datos.longitud_usuario,
            comercio.latitud,
            comercio.longitud,
        )
        if distancia > self.RADIO_CANJE_PRESENCIAL_METROS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Debes estar en el local para canjear; "
                    f"estás a {round(distancia)} m"
                ),
            )

        if self.repo.contar_canjes_usuario_hoy(usuario_id) >= 1:
            raise HTTPException(
                status_code=400,
                detail="Ya realizaste tu canje diario",
            )

        ahora = datetime.now(timezone.utc).replace(tzinfo=None)
        ultimo_canje = self.repo.obtener_ultimo_canje_en_comercio(
            usuario_id,
            comercio.id,
        )
        if ultimo_canje:
            dias_transcurridos = (ahora - ultimo_canje.fecha_canje).days
            if dias_transcurridos < self.COOLDOWN_COMERCIO_DIAS:
                dias_restantes = self.COOLDOWN_COMERCIO_DIAS - dias_transcurridos
                raise HTTPException(
                    status_code=400,
                    detail=f"Podrás volver a canjear en {dias_restantes} días",
                )

        canjes_hoy = self.repo.contar_canjes_recompensa_hoy(recompensa.id)
        if canjes_hoy >= recompensa.cupo_diario_maximo:
            raise HTTPException(
                status_code=400,
                detail="Se agotó el cupo diario de esta recompensa",
            )

        lotes = self.repo.obtener_lotes_vigentes(usuario_id, bloquear=True)
        saldo = sum(lote.cantidad_disponible for lote in lotes)
        if saldo < recompensa.costo_stravacoins:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Saldo insuficiente: tienes {saldo} StravaCoins "
                    f"y necesitas {recompensa.costo_stravacoins}"
                ),
            )

        por_descontar = recompensa.costo_stravacoins
        for lote in lotes:
            cantidad = min(lote.cantidad_disponible, por_descontar)
            lote.cantidad_disponible -= cantidad
            por_descontar -= cantidad
            if por_descontar == 0:
                break

        codigo = f"STRC-{secrets.token_hex(4).upper()}"
        expira = ahora + timedelta(minutes=5)
        canje = CanjeStravaCoins(
            usuario_id=usuario_id,
            comercio_id=comercio.id,
            recompensa_id=recompensa.id,
            stravacoins_gastados=recompensa.costo_stravacoins,
            codigo_validacion_vivo=codigo,
            fecha_canje=ahora,
            expira_validacion_en=expira,
        )
        self.base_datos.add(canje)
        self.base_datos.commit()
        self.base_datos.refresh(canje)
        return ComprobanteCanjeEsquema(
            canje_id=canje.id,
            comercio=comercio.nombre,
            recompensa=recompensa.titulo,
            stravacoins_gastados=canje.stravacoins_gastados,
            codigo_validacion_vivo=canje.codigo_validacion_vivo,
            fecha_canje=canje.fecha_canje,
            expira_validacion_en=canje.expira_validacion_en,
            mensaje_pantalla=(
                "Muestra este código al cajero antes de 5 minutos"
            ),
        )

    def listar_canjes_usuario(
        self,
        usuario_id: int,
    ) -> list[ComprobanteCanjeEsquema]:
        return [
            ComprobanteCanjeEsquema(
                canje_id=canje.id,
                comercio=canje.comercio.nombre,
                recompensa=canje.recompensa.titulo,
                stravacoins_gastados=canje.stravacoins_gastados,
                codigo_validacion_vivo=canje.codigo_validacion_vivo,
                fecha_canje=canje.fecha_canje,
                expira_validacion_en=canje.expira_validacion_en,
                mensaje_pantalla="Canje registrado.",
            )
            for canje in self.repo.listar_canjes_usuario(usuario_id)
        ]

    def obtener_ranking_semanal(self) -> list[FilaRankingDistanciaEsquema]:
        filas = self.repo.ranking_semanal_distancia(limite=20)
        return [
            FilaRankingDistanciaEsquema(
                posicion=posicion,
                usuario_id=fila.id,
                nombre_atleta=f"{fila.nombre} {fila.apellido}",
                ciudad=fila.ciudad,
                km_semana=round(float(fila.total_metros) / 1000, 2),
                stravacoins_generados_semana=int(fila.total_coins),
            )
            for posicion, fila in enumerate(filas, start=1)
        ]
