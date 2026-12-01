from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.db.models.actividad_model import Actividad
from src.db.models.segmento_model import EsfuerzoSegmento, Segmento
from src.db.models.usuario_model import Usuario
from src.repositories.segmento_repository import SegmentoRepository
from src.schemas.esquemas_strava import (
    CrearSegmento,
    FilaClasificacion,
    RegistrarEsfuerzo,
)


class SegmentoService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = SegmentoRepository(db)

    def crear(self, creador_id: int, datos: CrearSegmento):
        pendiente = round(datos.desnivel_positivo_metros / datos.distancia_metros * 100, 2)
        trazado = [p.model_dump() for p in datos.trazado_gps] if datos.trazado_gps else None
        segmento = Segmento(
            creador_id=creador_id,
            nombre=datos.nombre,
            ciudad=datos.ciudad,
            tipo_deporte=datos.tipo_deporte,
            distancia_metros=datos.distancia_metros,
            desnivel_positivo_metros=datos.desnivel_positivo_metros,
            pendiente_promedio_porcentaje=pendiente,
            lat_inicio=datos.lat_inicio,
            lon_inicio=datos.lon_inicio,
            lat_fin=datos.lat_fin,
            lon_fin=datos.lon_fin,
            trazado_gps=trazado,
        )
        return self.repo.crear(segmento)

    def listar(self, tipo_deporte: str | None, ciudad: str | None):
        return self.repo.listar(tipo_deporte, ciudad)

    def obtener(self, segmento_id: int):
        segmento = self.repo.obtener_por_id(segmento_id)
        if not segmento:
            raise HTTPException(status_code=404, detail="Segmento no encontrado")
        return segmento

    def registrar_esfuerzo(
        self,
        segmento_id: int,
        usuario_id: int,
        datos: RegistrarEsfuerzo,
    ):
        segmento = self.obtener(segmento_id)
        if datos.actividad_id:
            actividad = self.db.query(Actividad).filter(Actividad.id == datos.actividad_id).first()
            if not actividad or actividad.usuario_id != usuario_id:
                raise HTTPException(status_code=404, detail="Actividad vinculada no encontrada")

        distancia_km = segmento.distancia_metros / 1000
        horas = datos.tiempo_segundos / 3600
        minutos = datos.tiempo_segundos / 60
        velocidad = round(distancia_km / horas, 2)
        ritmo = round(minutos / distancia_km, 2) if distancia_km else None
        esfuerzo = EsfuerzoSegmento(
            segmento_id=segmento_id,
            usuario_id=usuario_id,
            actividad_id=datos.actividad_id,
            tiempo_segundos=datos.tiempo_segundos,
            velocidad_promedio_kmh=velocidad,
            ritmo_promedio_min_km=ritmo,
        )
        return self.repo.registrar_esfuerzo(esfuerzo)

    def clasificacion(self, segmento_id: int):
        self.obtener(segmento_id)
        esfuerzos = self.repo.esfuerzos_ordenados(segmento_id)
        mejores = {}
        for esfuerzo in esfuerzos:
            mejores.setdefault(esfuerzo.usuario_id, esfuerzo)

        ranking = []
        for posicion, esfuerzo in enumerate(mejores.values(), start=1):
            atleta = self.db.query(Usuario).filter(Usuario.id == esfuerzo.usuario_id).first()
            ranking.append(FilaClasificacion(
                posicion=posicion,
                es_kom=posicion == 1,
                esfuerzo_id=esfuerzo.id,
                usuario_id=esfuerzo.usuario_id,
                nombre_atleta=f"{atleta.nombre} {atleta.apellido}" if atleta else "Atleta",
                actividad_id=esfuerzo.actividad_id,
                tiempo_segundos=esfuerzo.tiempo_segundos,
                velocidad_promedio_kmh=esfuerzo.velocidad_promedio_kmh,
                ritmo_promedio_min_km=esfuerzo.ritmo_promedio_min_km,
                fecha_esfuerzo=esfuerzo.fecha_esfuerzo,
            ))
        return ranking
