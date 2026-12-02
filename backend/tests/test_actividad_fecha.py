from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError

from src.schemas.esquemas import CrearActividad


def activity_payload(**overrides):
    payload = {
        "titulo": "Caminata",
        "tipo_deporte": "caminata",
        "distancia_metros": 1200,
        "duracion_segundos": 900,
    }
    return {**payload, **overrides}


def test_manual_activity_accepts_calendar_date():
    selected_date = datetime.now(timezone.utc) - timedelta(days=2)

    activity = CrearActividad(
        **activity_payload(fecha_actividad=selected_date.isoformat()),
    )

    assert activity.fecha_actividad == selected_date
    assert activity.fuente_externa is None


def test_manual_activity_rejects_future_calendar_date():
    future_date = datetime.now(timezone.utc) + timedelta(days=1)

    with pytest.raises(ValidationError, match="no puede ser futura"):
        CrearActividad(
            **activity_payload(fecha_actividad=future_date.isoformat()),
        )
