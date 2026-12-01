from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class SincronizarDistanciaEsquema(BaseModel):
    distancia_total_metros_dia: float = Field(ge=0)
    minutos_actividad_reportados: int = Field(gt=0, le=1440)
    deportes_detectados: list[str] = Field(
        default_factory=lambda: ["correr", "ciclismo", "natacion", "caminata"]
    )
    fuente_datos: Literal[
        "apple_health",
        "health_connect",
        "garmin",
        "strava_actividad",
        "registro_manual",
    ] = "health_connect"


class RespuestaSincronizacionDistancia(BaseModel):
    fecha: date
    distancia_total_km_hoy: float
    stravacoins_ganados_hoy: int
    stravacoins_acreditados_ahora: int
    saldo_total_disponible: int


class LoteStravaCoinsEsquema(BaseModel):
    id: int
    cantidad_disponible: int
    fecha_obtencion: datetime
    fecha_vencimiento: datetime
    model_config = {"from_attributes": True}


class BilleteraStravaCoinsEsquema(BaseModel):
    usuario_id: int
    saldo_disponible: int
    stravacoins_proximos_a_vencer_7_dias: int
    puede_canjear_hoy: bool
    lotes_activos: list[LoteStravaCoinsEsquema]


class CrearComercioEsquema(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)
    rubro: Literal[
        "cafeteria",
        "gimnasio",
        "cine",
        "gastronomia",
        "bienestar",
        "indumentaria",
        "bicicleteria",
    ]
    direccion: str = Field(min_length=4, max_length=200)
    ciudad: str = Field(min_length=2, max_length=80)
    latitud: float = Field(ge=-90, le=90)
    longitud: float = Field(ge=-180, le=180)
    es_patrocinador: bool = False


class CrearRecompensaEsquema(BaseModel):
    titulo: str = Field(min_length=3, max_length=120)
    descripcion: Optional[str] = Field(default=None, max_length=300)
    costo_stravacoins: int = Field(gt=0)
    cupo_diario_maximo: int = Field(default=10, gt=0)


class RespuestaRecompensaEsquema(BaseModel):
    id: int
    comercio_id: int
    titulo: str
    descripcion: Optional[str]
    costo_stravacoins: int
    cupo_diario_maximo: int
    cupo_restante_hoy: int = 0
    model_config = {"from_attributes": True}


class RespuestaComercioEsquema(BaseModel):
    id: int
    nombre: str
    rubro: str
    direccion: str
    ciudad: str
    latitud: float
    longitud: float
    es_patrocinador: bool
    distancia_usuario_metros: Optional[float] = None
    recompensas: list[RespuestaRecompensaEsquema] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class SolicitarCanjePresencialEsquema(BaseModel):
    recompensa_id: int
    latitud_usuario: float = Field(ge=-90, le=90)
    longitud_usuario: float = Field(ge=-180, le=180)


class ComprobanteCanjeEsquema(BaseModel):
    canje_id: int
    comercio: str
    recompensa: str
    stravacoins_gastados: int
    codigo_validacion_vivo: str
    fecha_canje: datetime
    expira_validacion_en: datetime
    mensaje_pantalla: str


class FilaRankingDistanciaEsquema(BaseModel):
    posicion: int
    usuario_id: int
    nombre_atleta: str
    ciudad: Optional[str]
    km_semana: float
    stravacoins_generados_semana: int
