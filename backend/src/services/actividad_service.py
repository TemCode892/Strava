from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from src.db.models.actividad_model import Actividad
from src.repositories.actividad_repository import ActividadRepository
from src.repositories.equipamiento_repository import EquipamientoRepository
from src.repositories.social_repository import SocialRepository
from src.schemas.esquemas import CrearActividad, RespuestaActividad


class ActividadService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = ActividadRepository(db)

    def crear(self, usuario_id: int, datos: CrearActividad) -> Actividad:
        if datos.fuente_externa and datos.id_externo:
            existente = (
                self.db.query(Actividad)
                .filter(
                    Actividad.usuario_id == usuario_id,
                    Actividad.fuente_externa == datos.fuente_externa,
                    Actividad.id_externo == datos.id_externo,
                )
                .first()
            )
            if existente:
                return existente

        if datos.equipamiento_id:
            equipo_repo = EquipamientoRepository(self.db)
            equipo = equipo_repo.obtener_por_id(datos.equipamiento_id)
            if not equipo or equipo.usuario_id != usuario_id:
                raise HTTPException(status_code=404, detail="Equipamiento no encontrado")
            equipo.distancia_acumulada_metros += datos.distancia_metros
            equipo_repo.guardar(equipo)

        distancia_km = datos.distancia_metros / 1000
        horas = datos.duracion_segundos / 3600
        minutos = datos.duracion_segundos / 60
        velocidad = round(distancia_km / horas, 2) if horas else 0
        ritmo = round(minutos / distancia_km, 2) if distancia_km else None

        actividad = Actividad(
            usuario_id=usuario_id,
            equipamiento_id=datos.equipamiento_id,
            titulo=datos.titulo.strip(),
            descripcion=datos.descripcion.strip() if datos.descripcion else None,
            tipo_deporte=datos.tipo_deporte,
            distancia_metros=datos.distancia_metros,
            duracion_segundos=datos.duracion_segundos,
            desnivel_positivo_metros=datos.desnivel_positivo_metros,
            calorias=datos.calorias,
            velocidad_promedio_kmh=velocidad,
            ritmo_promedio_min_km=ritmo,
            ruta_gps=[punto.model_dump() for punto in datos.ruta_gps] if datos.ruta_gps else None,
            fuente_externa=datos.fuente_externa,
            id_externo=datos.id_externo,
            fecha_creacion=datos.fecha_actividad,
        )
        return self.repo.crear(actividad)

    def obtener(self, actividad_id: int) -> Actividad:
        actividad = self.repo.obtener_por_id(actividad_id)
        if not actividad:
            raise HTTPException(status_code=404, detail="Actividad no encontrada")
        return actividad

    def actualizar_foto(
        self,
        actividad_id: int,
        usuario_id: int,
        foto_url: str,
    ) -> Actividad:
        actividad = self.obtener(actividad_id)
        if actividad.usuario_id != usuario_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para modificar esta actividad",
            )
        actividad.foto_url = foto_url
        self.db.commit()
        self.db.refresh(actividad)
        return actividad

    def listar_usuario(self, usuario_id: int):
        return self.repo.listar_por_usuario(usuario_id)

    def obtener_feed(self, usuario_id: int, skip: int, limit: int):
        ids = SocialRepository(self.db).ids_seguidos(usuario_id) + [usuario_id]
        actividades = self.repo.listar_feed(ids, limit, skip)
        resultado = []
        for actividad in actividades:
            datos = RespuestaActividad.model_validate(actividad).model_dump()
            datos.update(
                atleta_nombre=f"{actividad.usuario.nombre} {actividad.usuario.apellido}",
                kudos_count=len(actividad.kudos),
                kudo_activo=any(
                    kudo.usuario_id == usuario_id for kudo in actividad.kudos
                ),
                comentarios_count=len(actividad.comentarios),
            )
            resultado.append(datos)
        return resultado

    def eliminar(self, actividad_id: int, usuario_id: int):
        actividad = self.obtener(actividad_id)
        if actividad.usuario_id != usuario_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para eliminar esta actividad",
            )
        self.repo.eliminar(actividad)

    def estadisticas(self, usuario_id: int):
        actividades = self.repo.listar_por_usuario(usuario_id, limite=1000)
        return {
            "usuario_id": usuario_id,
            "total_actividades": len(actividades),
            "distancia_total_km": round(sum(a.distancia_metros for a in actividades) / 1000, 2),
            "tiempo_total_horas": round(sum(a.duracion_segundos for a in actividades) / 3600, 2),
            "desnivel_total_metros": round(sum(a.desnivel_positivo_metros for a in actividades), 1),
            "calorias_totales": sum(a.calorias or 0 for a in actividades),
        }

    def records(self, usuario_id: int):
        actividades = self.repo.listar_por_usuario(usuario_id, limite=1000)
        if not actividades:
            return {
                "usuario_id": usuario_id,
                "distancia_mas_larga_km": 0.0,
                "mayor_desnivel_metros": 0.0,
                "duracion_mas_larga_minutos": 0.0,
                "mejor_ritmo_correr_min_km": None,
                "mayor_velocidad_kmh": 0.0,
            }
        carreras = [
            actividad for actividad in actividades
            if actividad.tipo_deporte == "correr" and actividad.ritmo_promedio_min_km
        ]
        return {
            "usuario_id": usuario_id,
            "distancia_mas_larga_km": round(max(a.distancia_metros for a in actividades) / 1000, 2),
            "mayor_desnivel_metros": round(max(a.desnivel_positivo_metros for a in actividades), 1),
            "duracion_mas_larga_minutos": round(max(a.duracion_segundos for a in actividades) / 60, 1),
            "mejor_ritmo_correr_min_km": min(
                (a.ritmo_promedio_min_km for a in carreras),
                default=None,
            ),
            "mayor_velocidad_kmh": max(a.velocidad_promedio_kmh or 0 for a in actividades),
        }
