from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from src.db.models.usuario_model import Usuario
from src.repositories.usuario_repository import UsuarioRepository
from src.schemas.esquemas import (
    ActualizarUsuario,
    CrearUsuario,
    RespuestaPerfilPublico,
    RespuestaToken,
    RespuestaUsuario,
)
from src.seguridad import (
    crear_token_acceso,
    hashear_contrasena,
    verificar_contrasena,
)


class UsuarioService:
    def __init__(self, db: Session):
        self.repo = UsuarioRepository(db)

    def registrar(self, datos: CrearUsuario) -> RespuestaUsuario:
        if self.repo.obtener_por_correo(datos.correo):
            raise HTTPException(status_code=400, detail="El correo ya está registrado")
        usuario = Usuario(
            nombre=datos.nombre.strip(),
            apellido=datos.apellido.strip(),
            correo=str(datos.correo).lower(),
            contrasena_hash=hashear_contrasena(datos.contrasena),
            edad=datos.edad,
            ciudad=datos.ciudad,
            biografia=datos.biografia,
            peso_kg=datos.peso_kg,
        )
        return RespuestaUsuario.model_validate(self.repo.crear(usuario))

    def iniciar_sesion(self, correo: str, contrasena: str) -> RespuestaToken:
        usuario = self.repo.obtener_por_correo(correo.lower())
        if not usuario or not verificar_contrasena(contrasena, usuario.contrasena_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Correo o contraseña incorrectos",
            )
        return RespuestaToken(access_token=crear_token_acceso({"sub": str(usuario.id)}))

    def obtener_perfil(self, usuario_id: int) -> RespuestaUsuario:
        usuario = self.repo.obtener_por_id(usuario_id)
        if not usuario:
            raise HTTPException(status_code=404, detail="Atleta no encontrado")
        return RespuestaUsuario.model_validate(usuario)

    def actualizar(self, usuario: Usuario, datos: ActualizarUsuario) -> RespuestaUsuario:
        cambios = datos.model_dump(exclude_unset=True)
        for campo, valor in cambios.items():
            if isinstance(valor, str):
                valor = valor.strip()
            setattr(usuario, campo, valor)
        return RespuestaUsuario.model_validate(self.repo.actualizar(usuario))

    def actualizar_foto(self, usuario: Usuario, foto_url: str) -> RespuestaUsuario:
        usuario.foto_url = foto_url
        return RespuestaUsuario.model_validate(self.repo.actualizar(usuario))

    def coincidencias_contactos(self, usuario_id: int, correos: list[str]):
        normalizados = {correo.strip().lower() for correo in correos}
        usuarios = self.repo.coincidir_correos(normalizados, usuario_id)
        return [RespuestaPerfilPublico.model_validate(usuario) for usuario in usuarios]

    def listar(self, limite: int, salto: int):
        return [
            RespuestaUsuario.model_validate(usuario)
            for usuario in self.repo.listar(limite, salto)
        ]
