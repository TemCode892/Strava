import json
import math
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

router = APIRouter(prefix="/api/ubicaciones", tags=["Ubicaciones"])
USER_AGENT = "StravaCoins/1.0 (https://strava-92n1.onrender.com)"


class UbicacionMarca(BaseModel):
    nombre: str
    direccion: str
    latitud: float
    longitud: float
    url_mapa: str


class RespuestaUbicaciones(BaseModel):
    fuente: str
    ubicaciones: list[UbicacionMarca]


def _obtener_json(url: str, data: bytes | None = None) -> dict | list:
    request = Request(
        url,
        data=data,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded" if data else "application/json",
        },
        method="POST" if data else "GET",
    )
    try:
        with urlopen(request, timeout=20) as response:
            return json.loads(response.read())
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=502,
            detail="No se pudo consultar el servicio cartográfico. Intenta nuevamente más tarde.",
        ) from error


def _direccion(tags: dict) -> str:
    calle = tags.get("addr:street")
    numero = tags.get("addr:housenumber")
    ciudad = tags.get("addr:city")
    partes = []
    if calle:
        partes.append(f"{calle} {numero or ''}".strip())
    if ciudad:
        partes.append(ciudad)
    return ", ".join(partes) or "Dirección no informada en OpenStreetMap"


@router.get("/marcas", response_model=RespuestaUbicaciones)
def buscar_ubicaciones_marca(
    marca: str = Query(min_length=2, max_length=80),
    ciudad: str = Query(default="Buenos Aires, Argentina", min_length=2, max_length=120),
):
    geocodificacion = _obtener_json(
        "https://nominatim.openstreetmap.org/search?"
        + urlencode({"q": ciudad, "format": "jsonv2", "limit": 1})
    )
    if not isinstance(geocodificacion, list) or not geocodificacion:
        return {"fuente": "OpenStreetMap", "ubicaciones": []}
    try:
        south, north, west, east = (
            float(value) for value in geocodificacion[0]["boundingbox"]
        )
    except (KeyError, TypeError, ValueError) as error:
        raise HTTPException(status_code=502, detail="La búsqueda de ciudad devolvió coordenadas inválidas") from error
    if not all(math.isfinite(value) for value in (south, north, west, east)):
        raise HTTPException(status_code=502, detail="La búsqueda de ciudad devolvió coordenadas inválidas")

    marca_regex = re.escape(marca.strip())
    bbox = f"({south},{west},{north},{east})"
    consulta = (
        "[out:json][timeout:20];("
        f'node["name"~"{marca_regex}",i]{bbox};'
        f'way["name"~"{marca_regex}",i]{bbox};'
        f'relation["name"~"{marca_regex}",i]{bbox};'
        f'node["brand"~"{marca_regex}",i]{bbox};'
        f'way["brand"~"{marca_regex}",i]{bbox};'
        f'relation["brand"~"{marca_regex}",i]{bbox};'
        ");out center tags 30;"
    )
    resultados = _obtener_json(
        "https://overpass-api.de/api/interpreter",
        urlencode({"data": consulta}).encode(),
    )
    elementos = resultados.get("elements", []) if isinstance(resultados, dict) else []
    ubicaciones = []
    for elemento in elementos:
        tags = elemento.get("tags", {})
        centro = elemento.get("center", {})
        latitud = elemento.get("lat", centro.get("lat"))
        longitud = elemento.get("lon", centro.get("lon"))
        tipo = elemento.get("type")
        identificador = elemento.get("id")
        if latitud is None or longitud is None or tipo not in {"node", "way", "relation"} or identificador is None:
            continue
        try:
            ubicaciones.append(
                UbicacionMarca(
                    nombre=tags.get("name") or tags.get("brand") or marca.strip(),
                    direccion=_direccion(tags),
                    latitud=float(latitud),
                    longitud=float(longitud),
                    url_mapa=f"https://www.openstreetmap.org/{tipo}/{identificador}",
                )
            )
        except (TypeError, ValueError):
            continue
    return {"fuente": "OpenStreetMap", "ubicaciones": ubicaciones}
