from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, computed_field, model_validator

from src.schemas.esquemas import PuntoGPS


class CrearEquipamiento(BaseModel):
    tipo: Literal["zapatillas", "bicicleta", "reloj", "otro"]
    nombre: str = Field(min_length=2, max_length=100)
    marca: str = Field(min_length=1, max_length=80)
    modelo: str = Field(min_length=1, max_length=80)
    distancia_inicial_km: float = Field(default=0, ge=0)
    distancia_maxima_km: float = Field(default=800, gt=0)
    es_principal: bool = False


class ActualizarEquipamiento(BaseModel):
    nombre: Optional[str] = Field(default=None, min_length=2, max_length=100)
    distancia_maxima_km: Optional[float] = Field(default=None, gt=0)
    es_principal: Optional[bool] = None
    retirado: Optional[bool] = None


class RespuestaEquipamiento(BaseModel):
    id: int
    usuario_id: int
    tipo: str
    nombre: str
    marca: str
    modelo: str
    distancia_acumulada_metros: float
    distancia_maxima_metros: float
    es_principal: bool
    retirado: bool
    fecha_creacion: datetime

    @computed_field
    @property
    def distancia_acumulada_km(self) -> float:
        return round(self.distancia_acumulada_metros / 1000, 2)

    @computed_field
    @property
    def porcentaje_desgaste(self) -> float:
        if self.distancia_maxima_metros <= 0:
            return 0
        return round(self.distancia_acumulada_metros / self.distancia_maxima_metros * 100, 1)

    model_config = {"from_attributes": True}


class CrearComentario(BaseModel):
    contenido: str = Field(min_length=1, max_length=500)


class RespuestaComentario(BaseModel):
    id: int
    usuario_id: int
    nombre_usuario: str
    actividad_id: int
    contenido: str
    fecha_creacion: datetime


class RespuestaNotificacion(BaseModel):
    id: int
    usuario_origen_id: int
    tipo: str
    mensaje: str
    actividad_id: Optional[int]
    leida: bool
    fecha_creacion: datetime
    model_config = {"from_attributes": True}


class CrearMensaje(BaseModel):
    contenido: str = Field(min_length=1, max_length=2000)


class RespuestaMensaje(BaseModel):
    id: int
    remitente_id: int
    destinatario_id: int
    contenido: str
    leido: bool
    fecha_creacion: datetime
    model_config = {"from_attributes": True}


class RespuestaConversacion(BaseModel):
    interlocutor_id: int
    nombre_interlocutor: str
    apellido_interlocutor: str
    ultimo_mensaje: str
    ultimo_mensaje_fecha: datetime
    no_leidos: int


class CrearEvento(BaseModel):
    titulo: str = Field(min_length=3, max_length=120)
    descripcion: Optional[str] = Field(default=None, max_length=1000)
    categoria: Literal["club", "race"] = "club"
    tipo_deporte: Literal[
        "correr", "carrera-montana", "ciclismo", "mtb", "gravel",
        "caminata", "senderismo", "natacion", "remo", "kayak",
        "entrenamiento", "patinaje",
    ]
    fecha_inicio: datetime
    ubicacion: str = Field(min_length=3, max_length=200)
    ciudad: Optional[str] = Field(default=None, max_length=80)
    latitud: Optional[float] = Field(default=None, ge=-90, le=90)
    longitud: Optional[float] = Field(default=None, ge=-180, le=180)
    distancia_metros: Optional[float] = Field(default=None, gt=0)


class RespuestaEvento(BaseModel):
    id: int
    creador_id: int
    titulo: str
    descripcion: Optional[str]
    categoria: str
    tipo_deporte: str
    fecha_inicio: datetime
    ubicacion: str
    ciudad: Optional[str]
    latitud: Optional[float]
    longitud: Optional[float]
    distancia_metros: Optional[float]
    total_participantes: int


class CrearSegmento(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    ciudad: Optional[str] = Field(default=None, max_length=80)
    tipo_deporte: Literal["correr", "ciclismo", "caminata", "senderismo"]
    distancia_metros: float = Field(gt=0)
    desnivel_positivo_metros: float = Field(default=0, ge=0)
    lat_inicio: float = Field(ge=-90, le=90)
    lon_inicio: float = Field(ge=-180, le=180)
    lat_fin: float = Field(ge=-90, le=90)
    lon_fin: float = Field(ge=-180, le=180)
    trazado_gps: Optional[list[PuntoGPS]] = None


class RegistrarEsfuerzo(BaseModel):
    tiempo_segundos: Optional[int] = Field(default=None, gt=0)
    actividad_id: Optional[int] = None

    @model_validator(mode="after")
    def validar_origen(self):
        if self.tiempo_segundos is None and self.actividad_id is None:
            raise ValueError("Indica un tiempo o una actividad GPS")
        return self


class RespuestaEsfuerzo(BaseModel):
    id: int
    segmento_id: int
    usuario_id: int
    actividad_id: Optional[int]
    tiempo_segundos: int
    velocidad_promedio_kmh: float
    ritmo_promedio_min_km: Optional[float]
    validado_gps: bool
    fecha_esfuerzo: datetime
    model_config = {"from_attributes": True}


class RespuestaSegmento(BaseModel):
    id: int
    creador_id: int
    nombre: str
    ciudad: Optional[str]
    tipo_deporte: str
    distancia_metros: float
    desnivel_positivo_metros: float
    pendiente_promedio_porcentaje: float
    lat_inicio: float
    lon_inicio: float
    lat_fin: float
    lon_fin: float
    trazado_gps: Optional[list[dict]]
    fecha_creacion: datetime
    model_config = {"from_attributes": True}


class FilaClasificacion(BaseModel):
    posicion: int
    es_kom: bool
    esfuerzo_id: int
    usuario_id: int
    nombre_atleta: str
    actividad_id: Optional[int]
    tiempo_segundos: int
    velocidad_promedio_kmh: float
    ritmo_promedio_min_km: Optional[float]
    fecha_esfuerzo: datetime
    validado_gps: bool = False
