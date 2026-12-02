import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException

from src.services.premium_service import PremiumService


class FakeQuery:
    def __init__(self, subscription):
        self.subscription = subscription

    def filter(self, *_conditions):
        return self

    def first(self):
        return self.subscription


class FakeDatabase:
    def __init__(self, subscription):
        self.subscription = subscription

    def query(self, _model):
        return FakeQuery(self.subscription)


class PremiumGateTests(unittest.TestCase):
    @patch.dict(os.environ, {"MERCADOPAGO_ACCESS_TOKEN": ""})
    def test_free_account_is_rejected(self):
        service = PremiumService(FakeDatabase(None))

        with self.assertRaises(HTTPException) as error:
            service.exigir_activo(SimpleNamespace(id=1))

        self.assertEqual(error.exception.status_code, 403)

    @patch.dict(os.environ, {"MERCADOPAGO_ACCESS_TOKEN": ""})
    def test_authorized_subscription_is_allowed(self):
        subscription = SimpleNamespace(
            proveedor="mercado_pago",
            estado="authorized",
            id_suscripcion_proveedor="test-subscription",
            referencia_externa="test-reference",
        )
        service = PremiumService(FakeDatabase(subscription))

        service.exigir_activo(SimpleNamespace(id=1))

