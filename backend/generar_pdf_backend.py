import html
import sys
from pathlib import Path

import reportlab
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
)

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
EXTENSIONES_INCLUIDAS = {
    ".cjs",
    ".css",
    ".html",
    ".js",
    ".jsx",
    ".mjs",
    ".py",
    ".sql",
    ".scss",
    ".svg",
    ".md",
    ".txt",
    ".toml",
    ".ini",
    ".yaml",
    ".yml",
    ".json",
    ".ts",
    ".tsx",
    ".xml",
}
DIRECTORIOS_EXCLUIDOS = {
    ".git",
    ".venv",
    "venv",
    "node_modules",
    ".next",
    ".turbo",
    ".vercel",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    "coverage",
    "dist",
    "build",
    "test-results",
    "playwright-report",
    "android",
    "out",
}
ARCHIVOS_EXCLUIDOS = {
    ".env",
    ".env.local",
    "strava.db",
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lock",
}
ARCHIVOS_EJEMPLO_ENV = {".env.example", ".env.local.example"}
ARCHIVOS_SIN_EXTENSION = {
    ".gitignore",
    ".dockerignore",
    ".npmrc",
    ".nvmrc",
    "Dockerfile",
    "LICENSE",
    "Makefile",
}


def listar_archivos_proyecto(salida: Path) -> list[Path]:
    archivos = []
    salida_resuelta = salida.resolve()
    for archivo in PROJECT_DIR.rglob("*"):
        if not archivo.is_file():
            continue
        if archivo.resolve() == salida_resuelta:
            continue
        ruta_relativa = archivo.relative_to(PROJECT_DIR)
        if any(parte in DIRECTORIOS_EXCLUIDOS for parte in ruta_relativa.parts):
            continue
        if archivo.name in ARCHIVOS_EXCLUIDOS:
            continue
        if archivo.name.startswith(".env") and archivo.name not in ARCHIVOS_EJEMPLO_ENV:
            continue
        if (
            archivo.suffix.lower() not in EXTENSIONES_INCLUIDAS
            and archivo.name not in ARCHIVOS_EJEMPLO_ENV
            and archivo.name not in ARCHIVOS_SIN_EXTENSION
        ):
            continue
        archivos.append(archivo)
    return sorted(archivos, key=lambda ruta: ruta.relative_to(PROJECT_DIR).as_posix().lower())


def registrar_fuente() -> str:
    fuente = Path(reportlab.__file__).resolve().parent / "fonts" / "Vera.ttf"
    if fuente.exists():
        pdfmetrics.registerFont(TTFont("Vera", str(fuente)))
        return "Vera"
    return "Courier"


def encabezado_pie(pdf, documento) -> None:
    ancho, alto = A4
    pdf.saveState()
    pdf.setFillColor(colors.HexColor("#fc4c02"))
    pdf.rect(0, alto - 13 * mm, ancho, 13 * mm, fill=1, stroke=0)
    pdf.setFillColor(colors.white)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(15 * mm, alto - 8.5 * mm, "PROYECTO STRAVA — CÓDIGO FUENTE")
    pdf.setFillColor(colors.HexColor("#666666"))
    pdf.setFont("Helvetica", 8)
    pdf.drawRightString(ancho - 15 * mm, 8 * mm, f"Página {documento.page}")
    pdf.restoreState()


def generar_pdf(salida: Path) -> Path:
    salida.parent.mkdir(parents=True, exist_ok=True)
    archivos = listar_archivos_proyecto(salida)
    fuente_codigo = registrar_fuente()
    estilos = getSampleStyleSheet()
    estilo_titulo = ParagraphStyle(
        "TituloProyecto",
        parent=estilos["Title"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=25,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#fc4c02"),
        spaceAfter=12,
    )
    estilo_archivo = ParagraphStyle(
        "ArchivoProyecto",
        parent=estilos["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=13,
        textColor=colors.HexColor("#303846"),
        backColor=colors.HexColor("#f1f3f5"),
        borderPadding=5,
        spaceBefore=8,
        spaceAfter=5,
    )
    estilo_codigo = ParagraphStyle(
        "CodigoProyecto",
        fontName=fuente_codigo,
        fontSize=6,
        leading=7.4,
        textColor=colors.HexColor("#20242a"),
        leftIndent=3,
        rightIndent=3,
        wordWrap="CJK",
        splitLongWords=1,
        spaceAfter=0,
    )

    documento = SimpleDocTemplate(
        str(salida),
        pagesize=A4,
        rightMargin=14 * mm,
        leftMargin=14 * mm,
        topMargin=19 * mm,
        bottomMargin=14 * mm,
        title="Código fuente completo del proyecto Strava",
        author="Proyecto Strava",
    )
    contenido = [
        Spacer(1, 25 * mm),
        Paragraph("PROYECTO STRAVA", estilo_titulo),
        Paragraph(
            "Inventario de archivos fuente y configuración del frontend y backend",
            estilos["Normal"],
        ),
        Spacer(1, 5 * mm),
        Paragraph(f"Archivos incluidos: {len(archivos)}", estilos["Normal"]),
        Paragraph(
            "Se excluyen dependencias instaladas, compilaciones, bases de datos locales y archivos .env "
            "para no incluir datos personales ni secretos.",
            estilos["Normal"],
        ),
        PageBreak(),
    ]

    for archivo in archivos:
        ruta_relativa = archivo.relative_to(PROJECT_DIR).as_posix()
        contenido.append(
            Paragraph(html.escape(ruta_relativa), estilo_archivo)
        )
        try:
            lineas = archivo.read_text(encoding="utf-8").splitlines()
        except UnicodeDecodeError:
            lineas = archivo.read_text(encoding="utf-8", errors="replace").splitlines()
        if not lineas:
            contenido.append(Preformatted("(archivo vacío)", estilo_codigo))
        else:
            for numero, linea in enumerate(lineas, start=1):
                texto = html.escape(linea, quote=False)
                texto = texto.replace("\t", "&nbsp;&nbsp;&nbsp;&nbsp;")
                texto = texto.replace(" ", "&nbsp;")
                contenido.append(
                    Paragraph(f"{numero:05d}&nbsp;{texto or '&nbsp;'}", estilo_codigo)
                )
        contenido.append(Spacer(1, 2 * mm))

    documento.build(
        contenido,
        onFirstPage=encabezado_pie,
        onLaterPages=encabezado_pie,
    )
    return salida


if __name__ == "__main__":
    destino = Path(sys.argv[1]) if len(sys.argv) > 1 else BACKEND_DIR / "programa_completo.pdf"
    print(generar_pdf(destino))
