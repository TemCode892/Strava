from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, computed_field

from src.schemas.esquemas import PuntoGPS


class CrearClub(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    descripcion: Optional[str] = Field(default=None, max_length=1000)
    ciudad: Optional[str] = Field(default=None, max_length=80)
    tipo_deporte: Literal[
        "correr", "carrera-montana", "ciclismo", "mtb", "gravel",
        "caminata", "senderismo", "natacion", "remo", "kayak",
        "entrenamiento", "patinaje",
    ]
    privado: bool = False


class RespuestaClub(BaseModel):
    id: int
    creador_id: int
    nombre: str
    descripcion: Optional[str]
    ciudad: Optional[str]
    tipo_deporte: str
    privado: bool
    total_miembros: int = 0
    fecha_creacion: datetime
    model_config = {"from_attributes": True}


class CrearReto(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    descripcion: Optional[str] = Field(default=None, max_length=1000)
    tipo_objetivo: Literal["distancia_km", "desnivel_metros", "numero_actividades"]
    meta_valor: float = Field(gt=0)
    tipo_deporte: Optional[Literal[
        "correr", "carrera-montana", "ciclismo", "mtb", "gravel",
        "caminata", "senderismo", "natacion", "remo", "kayak",
        "entrenamiento", "patinaje",
    ]] = None
    fecha_inicio: datetime
    fecha_fin: datetime


class RespuestaReto(BaseModel):
    id: int
    creador_id: int
    nombre: str
    descripcion: Optional[str]
    tipo_objetivo: str
    meta_valor: float
    tipo_deporte: Optional[str]
    fecha_inicio: datetime
    fecha_fin: datetime
    fecha_creacion: datetime
    total_inscritos: int = 0
    model_config = {"from_attributes": True}


class RespuestaParticipacionReto(BaseModel):
    reto_id: int
    usuario_id: int
    progreso: float
    completado: bool
    porcentaje: float


class ProgresoReto(BaseModel):
    reto_id: int
    titulo: str
    tipo_objetivo: str
    progreso_actual: float
    objetivo_km: float
    km_completados: float
    porcentaje_completado: float
    completado: bool


class CrearRutaPlanificada(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    descripcion: Optional[str] = Field(default=None, max_length=1000)
    ciudad: Optional[str] = Field(default=None, max_length=80)
    tipo_deporte: Literal["correr", "ciclismo", "caminata", "natacion", "senderismo"]
    distancia_metros: float = Field(gt=0)
    desnivel_positivo_metros: float = Field(default=0, ge=0)
    dificultad: Literal["facil", "media", "dificil"] = "media"
    trazado_gps: Optional[list[PuntoGPS]] = None
    puntos_gps: Optional[list[PuntoGPS]] = Field(default=None, min_length=2)
    publica: bool = True


class RespuestaRutaPlanificada(BaseModel):
    id: int
    creador_id: int
    nombre: str
    descripcion: Optional[str]
    ciudad: Optional[str]
    tipo_deporte: str
    distancia_metros: float
    desnivel_positivo_metros: float
    dificultad: str
    trazado_gps: Optional[list[dict]]
    publica: bool
    fecha_creacion: datetime

    @computed_field
    @property
    def puntos_gps(self) -> Optional[list[dict]]:
        return self.trazado_gps

    model_config = {"from_attributes": True}
