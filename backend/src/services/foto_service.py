from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"
MAX_FOTO_BYTES = 10 * 1024 * 1024
TIPOS_FOTO = {
    "image/jpeg": (".jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
    "image/png": (".png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/webp": (
        ".webp",
        lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP",
    ),
}


async def guardar_foto(file: UploadFile) -> str:
    tipo_foto = TIPOS_FOTO.get(file.content_type or "")
    if tipo_foto is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Formato no permitido. Usa una imagen JPEG, PNG o WebP",
        )

    contenido = await file.read(MAX_FOTO_BYTES + 1)
    if not contenido:
        raise HTTPException(status_code=400, detail="El archivo está vacío")
    if len(contenido) > MAX_FOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="La imagen no puede superar los 10 MB",
        )

    extension, validar_firma = tipo_foto
    if not validar_firma(contenido):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="El contenido del archivo no coincide con su formato",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    nombre_archivo = f"{uuid4().hex}{extension}"
    (UPLOADS_DIR / nombre_archivo).write_bytes(contenido)
    return f"/uploads/{nombre_archivo}"


def eliminar_foto(foto_url: str | None) -> None:
    if not foto_url or not foto_url.startswith("/uploads/"):
        return
    nombre_archivo = foto_url.removeprefix("/uploads/")
    if nombre_archivo and Path(nombre_archivo).name == nombre_archivo:
        (UPLOADS_DIR / nombre_archivo).unlink(missing_ok=True)

