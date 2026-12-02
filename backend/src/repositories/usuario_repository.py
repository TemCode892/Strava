from sqlalchemy import func
from sqlalchemy.orm import Session

from src.db.models.usuario_model import Usuario


class UsuarioRepository:
    def __init__(self, db: Session):
        self.db = db

    def crear(self, usuario: Usuario) -> Usuario:
        self.db.add(usuario)
        self.db.commit()
        self.db.refresh(usuario)
        return usuario

    def obtener_por_id(self, usuario_id: int):
        return self.db.query(Usuario).filter(Usuario.id == usuario_id).first()

    def obtener_por_correo(self, correo: str):
        return self.db.query(Usuario).filter(Usuario.correo == correo).first()

    def listar(self, limite: int, salto: int):
        return self.db.query(Usuario).offset(salto).limit(limite).all()

    def coincidir_correos(self, correos: set[str], excluir_usuario_id: int):
        if not correos:
            return []
        return (
            self.db.query(Usuario)
            .filter(
                Usuario.id != excluir_usuario_id,
                func.lower(Usuario.correo).in_(correos),
            )
            .order_by(Usuario.id.asc())
            .all()
        )

    def actualizar(self, usuario: Usuario) -> Usuario:
        self.db.commit()
        self.db.refresh(usuario)
        return usuario
