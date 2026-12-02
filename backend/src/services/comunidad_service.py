from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.db.models.actividad_model import Actividad
from src.db.models.comunidad_model import (
    Club,
    MiembroClub,
    Reto,
    RutaPlanificada,
    RutaGuardada,
)
from src.db.models.usuario_model import Usuario
from src.repositories.comunidad_repository import ComunidadRepository
from src.schemas.comunidad import (
    CrearClub,
    CrearReto,
    CrearRutaPlanificada,
)


class ComunidadService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = ComunidadRepository(db)

    def crear_club(self, creador_id: int, datos: CrearClub):
        nombre = datos.nombre.strip()
        if self.db.query(Club).filter(Club.nombre == nombre).first():
            raise HTTPException(
                status_code=400,
                detail="Ya existe un club con ese nombre",
            )
        valores = datos.model_dump()
        valores["nombre"] = nombre
        club = Club(creador_id=creador_id, **valores)
        try:
            club = self.repo.crear_club(club)
        except IntegrityError as error:
            self.db.rollback()
            raise HTTPException(status_code=400, detail="Ya existe un club con ese nombre") from error
        respuesta = club.__dict__.copy()
        respuesta["total_miembros"] = 1
        return respuesta

    def listar_clubes(self, ciudad: str | None):
        clubes = self.repo.listar_clubes(ciudad)
        if not clubes:
            self._crear_clubes_de_ejemplo()
            clubes = self.repo.listar_clubes(ciudad)
        resultado = []
        for club in clubes:
            datos = {
                field: getattr(club, field)
                for field in (
                    "id",
                    "creador_id",
                    "nombre",
                    "descripcion",
                    "ciudad",
                    "tipo_deporte",
                    "privado",
                    "fecha_creacion",
                )
            }
            datos["total_miembros"] = self.repo.contar_miembros(club.id)
            resultado.append(datos)
        return resultado

    def _crear_clubes_de_ejemplo(self):
        creador = self.db.query(Usuario).order_by(Usuario.id.asc()).first()
        if creador is None or self.db.query(Club.id).first() is not None:
            return

        ejemplos = (
            ("Running Palermo", "Entrenamientos tranquilos y series en los Bosques de Palermo.", "Buenos Aires", "correr"),
            ("Pedal Urbano", "Salidas grupales y recorridos seguros por la ciudad.", "Buenos Aires", "ciclismo"),
            ("Caminantes del Río", "Caminatas recreativas por parques y costanera.", "Buenos Aires", "caminata"),
            ("Kino Trail Crew", "Encuentros de trail y senderismo para todos los niveles.", "Buenos Aires", "senderismo"),
            ("Natación en Equipo", "Compartimos entrenamientos, técnica y objetivos de natación.", "Buenos Aires", "natacion"),
            ("MTB Oeste", "Rutas y salidas de mountain bike por la zona oeste.", "Buenos Aires", "mtb"),
        )
        try:
            for nombre, descripcion, ciudad, deporte in ejemplos:
                club = Club(
                    creador_id=creador.id,
                    nombre=nombre,
                    descripcion=descripcion,
                    ciudad=ciudad,
                    tipo_deporte=deporte,
                )
                self.db.add(club)
                self.db.flush()
                self.db.add(MiembroClub(
                    club_id=club.id,
                    usuario_id=creador.id,
                    rol="administrador",
                ))
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            if self.db.query(Club.id).first() is None:
                raise

    def ids_clubes_usuario(self, usuario_id: int):
        return self.repo.ids_clubes_usuario(usuario_id)

    def obtener_club(self, club_id: int):
        club = self.repo.obtener_club(club_id)
        if not club:
            raise HTTPException(status_code=404, detail="Club no encontrado")
        return club

    def alternar_membresia(self, club_id: int, usuario_id: int):
        club = self.obtener_club(club_id)
        membresia = self.repo.obtener_membresia(club_id, usuario_id)
        if membresia and club.creador_id == usuario_id:
            raise HTTPException(
                status_code=400,
                detail="El propietario no puede abandonar su propio club",
            )
        unido = self.repo.alternar_membresia(club_id, usuario_id)
        accion = "Te uniste al club" if unido else "Saliste del club"
        return {
            "mensaje": f"{accion} {club.nombre}",
            "unido": unido,
            "es_miembro": unido,
        }

    def listar_miembros_club(self, club_id: int):
        self.obtener_club(club_id)
        resultado = []
        for membresia in self.repo.listar_miembros(club_id):
            usuario = self.db.query(Usuario).filter(Usuario.id == membresia.usuario_id).first()
            resultado.append({
                "usuario_id": membresia.usuario_id,
                "nombre": usuario.nombre if usuario else "Atleta",
                "apellido": usuario.apellido if usuario else "",
                "foto_url": usuario.foto_url if usuario else None,
                "rol": membresia.rol,
                "fecha_union": membresia.fecha_union,
            })
        return resultado

    def obtener_actividades_club(self, club_id: int):
        self.obtener_club(club_id)
        miembros = self.repo.listar_miembros(club_id)
        ids = [membresia.usuario_id for membresia in miembros]
        if not ids:
            return []
        return (
            self.db.query(Actividad)
            .filter(Actividad.usuario_id.in_(ids))
            .order_by(Actividad.fecha_creacion.desc())
            .limit(30)
            .all()
        )

    def crear_reto(self, creador_id: int, datos: CrearReto):
        inicio = datos.fecha_inicio
        fin = datos.fecha_fin
        if fin <= inicio:
            raise HTTPException(status_code=400, detail="La fecha final debe ser posterior")
        reto = Reto(creador_id=creador_id, **datos.model_dump())
        return self.repo.crear_reto(reto)

    def listar_retos(self):
        retos = self.repo.listar_retos()
        resultado = []
        for reto in retos:
            datos = reto.__dict__.copy()
            datos["total_inscritos"] = self.repo.contar_inscritos(reto.id)
            resultado.append(datos)
        return resultado

    def obtener_reto(self, reto_id: int):
        reto = self.repo.obtener_reto(reto_id)
        if not reto:
            raise HTTPException(status_code=404, detail="Reto no encontrado")
        return reto

    def inscribir(self, reto_id: int, usuario_id: int):
        reto = self.obtener_reto(reto_id)
        participacion = self.repo.obtener_participacion(reto_id, usuario_id)
        if participacion:
            raise HTTPException(
                status_code=400,
                detail="Ya estás inscrito en este reto",
            )
        participacion = self.repo.inscribir_reto(reto_id, usuario_id)
        actividades = self.db.query(Actividad).filter(
            Actividad.usuario_id == usuario_id,
            Actividad.fecha_creacion >= reto.fecha_inicio,
            Actividad.fecha_creacion <= reto.fecha_fin,
        )
        if reto.tipo_deporte:
            actividades = actividades.filter(Actividad.tipo_deporte == reto.tipo_deporte)
        actividades = actividades.all()

        if reto.tipo_objetivo == "distancia_km":
            progreso = sum(a.distancia_metros for a in actividades) / 1000
        elif reto.tipo_objetivo == "desnivel_metros":
            progreso = sum(a.desnivel_positivo_metros for a in actividades)
        else:
            progreso = float(len(actividades))

        participacion.progreso = progreso
        participacion.completado = progreso >= reto.meta_valor
        self.db.commit()
        self.db.refresh(participacion)
        return {
            "reto_id": participacion.reto_id,
            "usuario_id": participacion.usuario_id,
            "progreso": round(progreso, 2),
            "completado": participacion.completado,
            "porcentaje": round(min(progreso / reto.meta_valor * 100, 100), 2),
        }

    def desinscribir(self, reto_id: int, usuario_id: int):
        participacion = self.repo.obtener_participacion(reto_id, usuario_id)
        if not participacion:
            raise HTTPException(status_code=404, detail="No estás inscrito en este reto")
        self.db.delete(participacion)
        self.db.commit()
        return {"reto_id": reto_id, "inscrito": False}

    def mi_progreso(self, reto_id: int, usuario_id: int):
        reto = self.obtener_reto(reto_id)
        participacion = self.repo.obtener_participacion(reto_id, usuario_id)
        if not participacion:
            participacion = self.repo.inscribir_reto(reto_id, usuario_id)

        actividades = self.db.query(Actividad).filter(
            Actividad.usuario_id == usuario_id,
            Actividad.fecha_creacion >= reto.fecha_inicio,
            Actividad.fecha_creacion <= reto.fecha_fin,
        )
        if reto.tipo_deporte:
            actividades = actividades.filter(Actividad.tipo_deporte == reto.tipo_deporte)
        actividades = actividades.all()

        if reto.tipo_objetivo == "distancia_km":
            progreso = sum(a.distancia_metros for a in actividades) / 1000
        elif reto.tipo_objetivo == "desnivel_metros":
            progreso = sum(a.desnivel_positivo_metros for a in actividades)
        else:
            progreso = float(len(actividades))
        participacion.progreso = progreso
        participacion.completado = progreso >= reto.meta_valor
        self.db.commit()
        porcentaje = round(min(progreso / reto.meta_valor * 100, 100), 2)
        return {
            "reto_id": reto_id,
            "titulo": reto.nombre,
            "tipo_objetivo": reto.tipo_objetivo,
            "progreso_actual": round(progreso, 2),
            "objetivo_km": reto.meta_valor if reto.tipo_objetivo == "distancia_km" else 0,
            "km_completados": round(progreso, 2) if reto.tipo_objetivo == "distancia_km" else 0,
            "porcentaje_completado": porcentaje,
            "completado": participacion.completado,
        }

    def progresos_usuario(self, usuario_id: int):
        participaciones = self.repo.listar_participaciones_usuario(usuario_id)
        return [
            self.mi_progreso(participacion.reto_id, usuario_id)
            for participacion in participaciones
        ]

    def crear_ruta(self, creador_id: int, datos: CrearRutaPlanificada):
        puntos = datos.puntos_gps or datos.trazado_gps
        trazado = [p.model_dump() for p in puntos] if puntos else None
        ruta = RutaPlanificada(
            creador_id=creador_id,
            trazado_gps=trazado,
            **datos.model_dump(exclude={"trazado_gps", "puntos_gps"}),
        )
        return self.repo.crear_ruta(ruta)

    def listar_rutas(self, ciudad: str | None, publica: bool | None):
        return self.repo.listar_rutas(ciudad, publica)

    def eliminar_ruta(self, ruta_id: int, usuario_id: int):
        ruta = self.repo.obtener_ruta(ruta_id)
        if not ruta:
            raise HTTPException(status_code=404, detail="Ruta no encontrada")
        if ruta.creador_id != usuario_id:
            raise HTTPException(
                status_code=403,
                detail="No puedes eliminar una ruta de otro atleta",
            )
        self.repo.eliminar_ruta(ruta)

    def ids_rutas_guardadas(self, usuario_id: int):
        return self.repo.ids_rutas_guardadas(usuario_id)

    def alternar_ruta_guardada(self, ruta_id: int, usuario_id: int):
        ruta = self.repo.obtener_ruta(ruta_id)
        if not ruta or (not ruta.publica and ruta.creador_id != usuario_id):
            raise HTTPException(status_code=404, detail="Ruta no encontrada")
        guardada = self.db.query(RutaGuardada).filter(
            RutaGuardada.ruta_id == ruta_id,
            RutaGuardada.usuario_id == usuario_id,
        ).first()
        if guardada:
            self.db.delete(guardada)
            resultado = False
        else:
            self.db.add(RutaGuardada(ruta_id=ruta_id, usuario_id=usuario_id))
            resultado = True
        self.db.commit()
        return {"ruta_id": ruta_id, "guardada": resultado}
