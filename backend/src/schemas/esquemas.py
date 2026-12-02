from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


class CrearUsuario(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    apellido: str = Field(min_length=2, max_length=100)
    correo: EmailStr
    contrasena: str = Field(min_length=8, max_length=72)
    edad: int = Field(ge=13)
    ciudad: Optional[str] = None
    biografia: Optional[str] = None
    peso_kg: Optional[float] = Field(default=None, gt=20, lt=300)


class ActualizarUsuario(BaseModel):
    nombre: Optional[str] = Field(default=None, min_length=2, max_length=100)
    apellido: Optional[str] = Field(default=None, min_length=2, max_length=100)
    ciudad: Optional[str] = None
    biografia: Optional[str] = None
    peso_kg: Optional[float] = Field(default=None, gt=20, lt=300)


class SolicitudCoincidenciasContactos(BaseModel):
    correos: list[EmailStr] = Field(default_factory=list, max_length=500)


class RespuestaUsuario(BaseModel):
    id: int
    nombre: str
    apellido: str
    correo: str
    edad: int
    ciudad: Optional[str]
    biografia: Optional[str]
    foto_url: Optional[str] = None
    peso_kg: Optional[float]
    model_config = {"from_attributes": True}


class RespuestaPerfilPublico(BaseModel):
    id: int
    nombre: str
    apellido: str
    ciudad: Optional[str]
    biografia: Optional[str]
    foto_url: Optional[str] = None
    model_config = {"from_attributes": True}


class RespuestaToken(BaseModel):
    access_token: str
    token_type: str = "bearer"


class PuntoGPS(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    ele: Optional[float] = None
    elapsed_seconds: Optional[float] = Field(default=None, ge=0)


class CrearActividad(BaseModel):
    titulo: str = Field(min_length=2, max_length=150)
    descripcion: Optional[str] = Field(default=None, max_length=1000)
    tipo_deporte: Literal[
        "correr",
        "carrera-montana",
        "ciclismo",
        "mtb",
        "gravel",
        "caminata",
        "natacion",
        "remo",
        "kayak",
        "senderismo",
        "entrenamiento",
        "patinaje",
    ]
    distancia_metros: float = Field(gt=0)
    duracion_segundos: int = Field(gt=0)
    desnivel_positivo_metros: float = Field(default=0, ge=0)
    calorias: Optional[int] = Field(default=None, ge=0)
    ruta_gps: Optional[list[PuntoGPS]] = None
    equipamiento_id: Optional[int] = None
    fuente_externa: Optional[Literal["health_connect"]] = None
    id_externo: Optional[str] = Field(default=None, min_length=1, max_length=200)
    fecha_actividad: Optional[datetime] = None

    @model_validator(mode="after")
    def validar_fuente_externa(self):
        if self.fuente_externa:
            if not self.id_externo or not self.fecha_actividad:
                raise ValueError("La fuente externa requiere un identificador y una fecha")
        elif self.id_externo:
            raise ValueError("El identificador externo requiere una fuente externa")
        return self


class RespuestaActividad(BaseModel):
    id: int
    usuario_id: int
    equipamiento_id: Optional[int]
    titulo: str
    descripcion: Optional[str]
    tipo_deporte: str
    distancia_metros: float
    duracion_segundos: int
    desnivel_positivo_metros: float
    calorias: Optional[int]
    ritmo_promedio_min_km: Optional[float]
    velocidad_promedio_kmh: Optional[float]
    ruta_gps: Optional[list[dict]]
    foto_url: Optional[str]
    fecha_creacion: datetime
    atleta_nombre: Optional[str] = None
    kudos_count: int = 0
    kudo_activo: bool = False
    comentarios_count: int = 0
    model_config = {"from_attributes": True}


class RespuestaFoto(BaseModel):
    foto_url: str
