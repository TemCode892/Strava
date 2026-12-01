from sqlalchemy.orm import Session

from src.db.models.segmento_model import EsfuerzoSegmento, Segmento


class SegmentoRepository:
    def __init__(self, db: Session):
        self.db = db

    def crear(self, segmento: Segmento):
        self.db.add(segmento)
        self.db.commit()
        self.db.refresh(segmento)
        return segmento

    def obtener_por_id(self, segmento_id: int):
        return self.db.query(Segmento).filter(Segmento.id == segmento_id).first()

    def listar(self, tipo_deporte: str | None, ciudad: str | None):
        consulta = self.db.query(Segmento)
        if tipo_deporte:
            consulta = consulta.filter(Segmento.tipo_deporte == tipo_deporte)
        if ciudad:
            consulta = consulta.filter(Segmento.ciudad.ilike(f"%{ciudad}%"))
        return consulta.order_by(Segmento.id.desc()).all()

    def registrar_esfuerzo(self, esfuerzo: EsfuerzoSegmento):
        self.db.add(esfuerzo)
        self.db.commit()
        self.db.refresh(esfuerzo)
        return esfuerzo

    def esfuerzos_ordenados(self, segmento_id: int):
        return (
            self.db.query(EsfuerzoSegmento)
            .filter(EsfuerzoSegmento.segmento_id == segmento_id)
            .order_by(
                EsfuerzoSegmento.validado_gps.desc(),
                EsfuerzoSegmento.tiempo_segundos.asc(),
                EsfuerzoSegmento.fecha_esfuerzo.asc(),
            )
            .all()
        )
