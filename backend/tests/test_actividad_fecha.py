from datetime import datetime, timedelta, timezone

import pytest

from src.schemas.esquemas import CrearActividad


def activity_payload(**overrides):
    payload = {
        "titulo": "Caminata",
        "tipo_deporte": "caminata",
        "distancia_metros": 1200,
        "duracion_segundos": 900,
    }
    return {**payload, **overrides}


@pytest.mark.parametrize("days_from_today", [-2, 0, 2])
def test_manual_activity_accepts_past_current_and_future_calendar_dates(days_from_today):
    selected_date = datetime.now(timezone.utc) + timedelta(days=days_from_today)

    activity = CrearActividad(
        **activity_payload(fecha_actividad=selected_date.isoformat()),
    )

    assert activity.fecha_actividad == selected_date
    assert activity.fuente_externa is None
