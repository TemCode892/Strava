import unittest
from types import SimpleNamespace

from fastapi import HTTPException
from pydantic import ValidationError

from src.services.segmento_service import tiempo_actividad_en_segmento
from src.schemas.esquemas_strava import RegistrarEsfuerzo
from src.services.stravacoins_service import ServicioStravaCoins


class TiempoActividadEnSegmentoTests(unittest.TestCase):
    def setUp(self):
        self.trazado = [
            {"lat": 0.0, "lon": 0.0},
            {"lat": 0.0, "lon": 0.01},
        ]
        self.segmento = SimpleNamespace(
            distancia_metros=1113,
            trazado_gps=self.trazado,
        )

    def test_deriva_duracion_de_puntos_gps_que_siguen_el_segmento(self):
        actividad = SimpleNamespace(
            ruta_gps=[
                {"lat": 0.0, "lon": 0.0, "elapsed_seconds": 15},
                {"lat": 0.0, "lon": 0.005, "elapsed_seconds": 65},
                {"lat": 0.0, "lon": 0.01, "elapsed_seconds": 115},
            ],
        )

        self.assertEqual(tiempo_actividad_en_segmento(self.segmento, actividad), 100)

    def test_rechaza_actividad_con_trazado_distinto(self):
        actividad = SimpleNamespace(
            ruta_gps=[
                {"lat": 0.01, "lon": 0.0, "elapsed_seconds": 0},
                {"lat": 0.01, "lon": 0.005, "elapsed_seconds": 50},
                {"lat": 0.01, "lon": 0.01, "elapsed_seconds": 100},
            ],
        )

        with self.assertRaises(HTTPException):
            tiempo_actividad_en_segmento(self.segmento, actividad)

    def test_rechaza_ruta_sin_tiempos_por_punto(self):
        actividad = SimpleNamespace(ruta_gps=self.trazado)

        with self.assertRaises(HTTPException):
            tiempo_actividad_en_segmento(self.segmento, actividad)

    def test_rechaza_tiempos_gps_que_van_hacia_atras(self):
        actividad = SimpleNamespace(
            ruta_gps=[
                {"lat": 0.0, "lon": 0.0, "elapsed_seconds": 10},
                {"lat": 0.0, "lon": 0.005, "elapsed_seconds": 5},
                {"lat": 0.0, "lon": 0.01, "elapsed_seconds": 20},
            ],
        )

        with self.assertRaises(HTTPException):
            tiempo_actividad_en_segmento(self.segmento, actividad)


class SegmentAndCoinInputTests(unittest.TestCase):
    def test_segment_effort_requires_manual_time_or_activity(self):
        with self.assertRaises(ValidationError):
            RegistrarEsfuerzo()

        self.assertEqual(RegistrarEsfuerzo(actividad_id=8).actividad_id, 8)

    def test_coins_distance_comes_from_timed_gps_points(self):
        activity = SimpleNamespace(
            fuente_externa=None,
            ruta_gps=[
                {
                    "lat": 0.0,
                    "lon": index * 0.0005,
                    "elapsed_seconds": index * 6,
                }
                for index in range(21)
            ],
        )

        distance = ServicioStravaCoins._distancia_validada_actividad(activity)

        self.assertGreater(distance, 1100)
        self.assertLess(distance, 1120)


if __name__ == "__main__":
    unittest.main()
