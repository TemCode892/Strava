import math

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


def _proyectar_en_trazado(lat: float, lon: float, trazado: list[dict]) -> tuple[float, float]:
    referencia_lat = trazado[0]["lat"]
    escala_x = 111_320 * max(0.01, abs(math.cos(math.radians(referencia_lat))))
    escala_y = 110_540
    puntos = [
        ((punto["lon"] - trazado[0]["lon"]) * escala_x, (punto["lat"] - referencia_lat) * escala_y)
        for punto in trazado
    ]
    x = (lon - trazado[0]["lon"]) * escala_x
    y = (lat - referencia_lat) * escala_y
    acumulado = 0.0
    mejor_distancia = float("inf")
    mejor_progreso = 0.0
    for inicio, fin in zip(puntos, puntos[1:]):
        delta_x = fin[0] - inicio[0]
        delta_y = fin[1] - inicio[1]
        longitud = (delta_x**2 + delta_y**2) ** 0.5
        if longitud == 0:
            continue
        fraccion = max(0.0, min(1.0, ((x - inicio[0]) * delta_x + (y - inicio[1]) * delta_y) / longitud**2))
        distancia = ((x - inicio[0] - fraccion * delta_x) ** 2 + (y - inicio[1] - fraccion * delta_y) ** 2) ** 0.5
        if distancia < mejor_distancia:
            mejor_distancia = distancia
            mejor_progreso = acumulado + fraccion * longitud
        acumulado += longitud
    return mejor_distancia, mejor_progreso


def _distancia_trazado(trazado: list[dict]) -> float:
    referencia_lat = trazado[0]["lat"]
    escala_x = 111_320 * max(0.01, abs(math.cos(math.radians(referencia_lat))))
    return sum(
        math.hypot(
            (siguiente["lon"] - anterior["lon"]) * escala_x,
            (siguiente["lat"] - anterior["lat"]) * 110_540,
        )
        for anterior, siguiente in zip(trazado, trazado[1:])
    )


def tiempo_actividad_en_segmento(segmento: Segmento, actividad: Actividad) -> int:
    trazado_segmento = segmento.trazado_gps or []
    trazado_actividad = actividad.ruta_gps or []
    if len(trazado_segmento) < 2:
        raise HTTPException(status_code=422, detail="El segmento no tiene un trazado GPS suficiente")
    if len(trazado_actividad) < 2 or any(punto.get("elapsed_seconds") is None for punto in trazado_actividad):
        raise HTTPException(status_code=422, detail="La actividad no contiene puntos GPS con tiempos")
    tiempos = [punto["elapsed_seconds"] for punto in trazado_actividad]
    if any(siguiente < anterior for anterior, siguiente in zip(tiempos, tiempos[1:])):
        raise HTTPException(status_code=422, detail="Los tiempos GPS de la actividad no son válidos")

    distancia_segmento = _distancia_trazado(trazado_segmento)
    tolerancia = min(35.0, max(15.0, distancia_segmento * 0.1))
    proyecciones = [
        _proyectar_en_trazado(punto["lat"], punto["lon"], trazado_segmento)
        for punto in trazado_actividad
    ]
    inicios = [
        indice for indice, (distancia, progreso) in enumerate(proyecciones)
        if distancia <= tolerancia and progreso <= tolerancia
    ]
    finales = [
        indice for indice, (distancia, progreso) in enumerate(proyecciones)
        if distancia <= tolerancia and progreso >= distancia_segmento - tolerancia
    ]
    mejores_tiempos = []
    for inicio in inicios:
        for fin in finales:
            if fin <= inicio:
                continue
            puntos = proyecciones[inicio : fin + 1]
            progreso_anterior = -tolerancia
            coincidencia_valida = True
            for distancia, progreso in puntos:
                if distancia > tolerancia or progreso < progreso_anterior - tolerancia:
                    coincidencia_valida = False
                    break
                progreso_anterior = max(progreso_anterior, progreso)
            if not coincidencia_valida:
                continue
            if max(progreso for _, progreso in puntos) - min(progreso for _, progreso in puntos) < distancia_segmento * 0.85:
                continue
            duracion = trazado_actividad[fin]["elapsed_seconds"] - trazado_actividad[inicio]["elapsed_seconds"]
            if duracion > 0:
                mejores_tiempos.append(round(duracion))
    if not mejores_tiempos:
        raise HTTPException(status_code=422, detail="El trazado GPS no coincide con el segmento")
    return min(mejores_tiempos)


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
        actividad = None
        validado_gps = False
        tiempo_segundos = datos.tiempo_segundos
        if datos.actividad_id is not None:
            actividad = self.db.query(Actividad).filter(Actividad.id == datos.actividad_id).first()
            if not actividad or actividad.usuario_id != usuario_id:
                raise HTTPException(status_code=404, detail="Actividad vinculada no encontrada")
            if actividad.tipo_deporte != segmento.tipo_deporte:
                raise HTTPException(status_code=422, detail="La actividad y el segmento deben ser del mismo deporte")
            tiempo_segundos = tiempo_actividad_en_segmento(segmento, actividad)
            validado_gps = True
        if tiempo_segundos is None:
            raise HTTPException(status_code=422, detail="No se pudo determinar el tiempo del esfuerzo")

        distancia_km = segmento.distancia_metros / 1000
        horas = tiempo_segundos / 3600
        minutos = tiempo_segundos / 60
        velocidad = round(distancia_km / horas, 2)
        ritmo = round(minutos / distancia_km, 2) if distancia_km else None
        esfuerzo = EsfuerzoSegmento(
            segmento_id=segmento_id,
            usuario_id=usuario_id,
            actividad_id=datos.actividad_id,
            tiempo_segundos=tiempo_segundos,
            velocidad_promedio_kmh=velocidad,
            ritmo_promedio_min_km=ritmo,
            validado_gps=validado_gps,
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
                es_kom=posicion == 1 and esfuerzo.validado_gps,
                esfuerzo_id=esfuerzo.id,
                usuario_id=esfuerzo.usuario_id,
                nombre_atleta=f"{atleta.nombre} {atleta.apellido}" if atleta else "Atleta",
                actividad_id=esfuerzo.actividad_id,
                tiempo_segundos=esfuerzo.tiempo_segundos,
                velocidad_promedio_kmh=esfuerzo.velocidad_promedio_kmh,
                ritmo_promedio_min_km=esfuerzo.ritmo_promedio_min_km,
                fecha_esfuerzo=esfuerzo.fecha_esfuerzo,
                validado_gps=esfuerzo.validado_gps,
            ))
        return ranking
