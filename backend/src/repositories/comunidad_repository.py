from sqlalchemy.orm import Session

from src.db.models.comunidad_model import (
    Club,
    MiembroClub,
    ParticipacionReto,
    Reto,
    RutaPlanificada,
    RutaGuardada,
)


class ComunidadRepository:
    def __init__(self, db: Session):
        self.db = db

    def crear_club(self, club: Club):
        self.db.add(club)
        self.db.commit()
        self.db.refresh(club)
        membresia = MiembroClub(
            club_id=club.id,
            usuario_id=club.creador_id,
            rol="administrador",
        )
        self.db.add(membresia)
        self.db.commit()
        return club

    def listar_clubes(self, ciudad: str | None):
        consulta = self.db.query(Club)
        if ciudad:
            consulta = consulta.filter(Club.ciudad.ilike(f"%{ciudad}%"))
        return consulta.order_by(Club.id.desc()).all()

    def obtener_club(self, club_id: int):
        return self.db.query(Club).filter(Club.id == club_id).first()

    def obtener_membresia(self, club_id: int, usuario_id: int):
        return self.db.query(MiembroClub).filter(
            MiembroClub.club_id == club_id,
            MiembroClub.usuario_id == usuario_id,
        ).first()

    def contar_miembros(self, club_id: int):
        return self.db.query(MiembroClub).filter(MiembroClub.club_id == club_id).count()

    def listar_miembros(self, club_id: int):
        return (
            self.db.query(MiembroClub)
            .filter(MiembroClub.club_id == club_id)
            .order_by(MiembroClub.fecha_union.asc())
            .all()
        )

    def ids_clubes_usuario(self, usuario_id: int):
        filas = self.db.query(MiembroClub.club_id).filter(
            MiembroClub.usuario_id == usuario_id
        ).all()
        return [fila[0] for fila in filas]

    def alternar_membresia(self, club_id: int, usuario_id: int):
        membresia = self.obtener_membresia(club_id, usuario_id)
        if membresia:
            self.db.delete(membresia)
            self.db.commit()
            return False
        membresia = MiembroClub(club_id=club_id, usuario_id=usuario_id)
        self.db.add(membresia)
        self.db.commit()
        return True

    def crear_reto(self, reto: Reto):
        self.db.add(reto)
        self.db.commit()
        self.db.refresh(reto)
        return reto

    def listar_retos(self):
        return self.db.query(Reto).order_by(Reto.fecha_inicio.desc()).all()

    def contar_inscritos(self, reto_id: int):
        return self.db.query(ParticipacionReto).filter(
            ParticipacionReto.reto_id == reto_id
        ).count()

    def obtener_reto(self, reto_id: int):
        return self.db.query(Reto).filter(Reto.id == reto_id).first()

    def obtener_participacion(self, reto_id: int, usuario_id: int):
        return self.db.query(ParticipacionReto).filter(
            ParticipacionReto.reto_id == reto_id,
            ParticipacionReto.usuario_id == usuario_id,
        ).first()

    def listar_participaciones_usuario(self, usuario_id: int):
        return (
            self.db.query(ParticipacionReto)
            .filter(ParticipacionReto.usuario_id == usuario_id)
            .order_by(ParticipacionReto.reto_id.asc())
            .all()
        )

    def inscribir_reto(self, reto_id: int, usuario_id: int):
        participacion = ParticipacionReto(reto_id=reto_id, usuario_id=usuario_id)
        self.db.add(participacion)
        self.db.commit()
        self.db.refresh(participacion)
        return participacion

    def crear_ruta(self, ruta: RutaPlanificada):
        self.db.add(ruta)
        self.db.commit()
        self.db.refresh(ruta)
        return ruta

    def obtener_ruta(self, ruta_id: int):
        return self.db.query(RutaPlanificada).filter(
            RutaPlanificada.id == ruta_id
        ).first()

    def eliminar_ruta(self, ruta: RutaPlanificada):
        self.db.delete(ruta)
        self.db.commit()

    def listar_rutas(self, ciudad: str | None, publica: bool | None):
        consulta = self.db.query(RutaPlanificada)
        if ciudad:
            consulta = consulta.filter(RutaPlanificada.ciudad.ilike(f"%{ciudad}%"))
        if publica is not None:
            consulta = consulta.filter(RutaPlanificada.publica == publica)
        return consulta.order_by(RutaPlanificada.id.desc()).all()

    def ids_rutas_guardadas(self, usuario_id: int):
        filas = self.db.query(RutaGuardada.ruta_id).filter(
            RutaGuardada.usuario_id == usuario_id
        ).all()
        return [fila[0] for fila in filas]
