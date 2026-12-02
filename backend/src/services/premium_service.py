import json
import os
import uuid
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from src.db.models.premium_model import PlanPremium, SuscripcionPremium
from src.db.models.usuario_model import Usuario

MERCADOPAGO_API = "https://api.mercadopago.com"


class PremiumService:
    def __init__(self, db: Session):
        self.db = db
        self.price_ars = int(os.getenv("PREMIUM_PRICE_ARS", "10000"))
        self.trial_days = int(os.getenv("PREMIUM_TRIAL_DAYS", "7"))

    def plan(self):
        mp_ready = bool(os.getenv("MERCADOPAGO_ACCESS_TOKEN"))
        return {
            "precio_mensual_ars": self.price_ars,
            "dias_prueba": self.trial_days,
            "proveedores": [
                {
                    "id": "mercado_pago",
                    "nombre": "Mercado Pago",
                    "disponible": mp_ready,
                    "detalle": "Checkout alojado; plan configurado para tarjetas de débito.",
                },
                {
                    "id": "modo",
                    "nombre": "MODO",
                    "disponible": False,
                    "detalle": "Requiere credenciales y contrato de comercio MODO.",
                },
                {
                    "id": "santander",
                    "nombre": "Santander",
                    "disponible": False,
                    "detalle": "Requiere definir y configurar el adquirente/API de Santander.",
                },
            ],
        }

    def iniciar_checkout(self, usuario: Usuario, proveedor: str):
        if proveedor != "mercado_pago":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"El proveedor {proveedor} todavía no está configurado para cobrar.",
            )
        token = os.getenv("MERCADOPAGO_ACCESS_TOKEN")
        if not token:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Mercado Pago no está configurado. Define MERCADOPAGO_ACCESS_TOKEN en el backend.",
            )
        app_url = (
            os.getenv("PUBLIC_APP_URL")
            or os.getenv("RENDER_EXTERNAL_URL")
            or "http://localhost:3000"
        ).rstrip("/")
        plan = self._obtener_o_crear_plan(token, app_url)

        existente = self.db.query(SuscripcionPremium).filter(
            SuscripcionPremium.usuario_id == usuario.id,
            SuscripcionPremium.proveedor == proveedor,
        ).first()
        if existente and existente.estado == "authorized":
            raise HTTPException(status_code=409, detail="Ya tienes una suscripción Premium activa.")
        if existente and existente.estado == "pending" and existente.url_checkout:
            return {
                "proveedor": proveedor,
                "url_checkout": existente.url_checkout,
                "estado": existente.estado,
            }

        referencia = uuid.uuid4().hex
        respuesta = self._solicitar(
            token,
            "POST",
            "/preapproval",
            {
                "preapproval_plan_id": plan.id_plan_proveedor,
                "payer_email": usuario.correo,
                "external_reference": referencia,
                "back_url": f"{app_url}/?vista=premium",
                "status": "pending",
            },
        )
        subscription_id = respuesta.get("id")
        checkout_url = respuesta.get("init_point")
        if not subscription_id or not checkout_url:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Mercado Pago no devolvió una URL de checkout válida.",
            )

        if existente:
            existente.id_suscripcion_proveedor = str(subscription_id)
            existente.referencia_externa = referencia
            existente.url_checkout = str(checkout_url)
            existente.estado = str(respuesta.get("status", "pending"))
            existente.fecha_actualizacion_proveedor = datetime.now(timezone.utc).replace(tzinfo=None)
        else:
            existente = SuscripcionPremium(
                usuario_id=usuario.id,
                proveedor=proveedor,
                id_suscripcion_proveedor=str(subscription_id),
                referencia_externa=referencia,
                url_checkout=str(checkout_url),
                estado=str(respuesta.get("status", "pending")),
            )
            self.db.add(existente)
        self.db.commit()
        return {
            "proveedor": proveedor,
            "url_checkout": str(checkout_url),
            "estado": existente.estado,
        }

    def estado(self, usuario: Usuario):
        subscription = self.db.query(SuscripcionPremium).filter(
            SuscripcionPremium.usuario_id == usuario.id,
            SuscripcionPremium.proveedor == "mercado_pago",
        ).first()
        if subscription and os.getenv("MERCADOPAGO_ACCESS_TOKEN"):
            token = os.environ["MERCADOPAGO_ACCESS_TOKEN"]
            remote = self._solicitar(
                token,
                "GET",
                f"/preapproval/{subscription.id_suscripcion_proveedor}",
            )
            if remote.get("external_reference") != subscription.referencia_externa:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="La suscripción consultada no coincide con esta cuenta.",
                )
            subscription.estado = str(remote.get("status", subscription.estado))
            subscription.fecha_actualizacion_proveedor = datetime.now(timezone.utc).replace(tzinfo=None)
            self.db.commit()
        return {
            "activo": bool(subscription and subscription.estado == "authorized"),
            "proveedor": subscription.proveedor if subscription else None,
            "estado": subscription.estado if subscription else None,
            "precio_mensual_ars": self.price_ars,
            "dias_prueba": self.trial_days,
        }

    def exigir_activo(self, usuario: Usuario):
        if not self.estado(usuario)["activo"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Esta función requiere una suscripción Kino Premium activa.",
            )

    def _obtener_o_crear_plan(self, token: str, app_url: str):
        plan = self.db.query(PlanPremium).filter(
            PlanPremium.proveedor == "mercado_pago",
            PlanPremium.precio_mensual_ars == self.price_ars,
            PlanPremium.dias_prueba == self.trial_days,
        ).first()
        if plan:
            return plan

        respuesta = self._solicitar(
            token,
            "POST",
            "/preapproval_plan",
            {
                "reason": "Strava Premium",
                "auto_recurring": {
                    "frequency": 1,
                    "frequency_type": "months",
                    "transaction_amount": self.price_ars,
                    "currency_id": "ARS",
                    "free_trial": {
                        "frequency": self.trial_days,
                        "frequency_type": "days",
                    },
                },
                "payment_methods_allowed": {
                    "payment_types": [{"id": "debit_card"}],
                },
                "back_url": f"{app_url}/?vista=premium",
            },
        )
        plan_id = respuesta.get("id")
        if not plan_id:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Mercado Pago no devolvió un identificador de plan.",
            )
        plan = PlanPremium(
            proveedor="mercado_pago",
            precio_mensual_ars=self.price_ars,
            dias_prueba=self.trial_days,
            id_plan_proveedor=str(plan_id),
        )
        self.db.add(plan)
        self.db.commit()
        self.db.refresh(plan)
        return plan

    @staticmethod
    def _solicitar(token: str, method: str, path: str, payload: dict | None = None):
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(
            f"{MERCADOPAGO_API}{path}",
            data=body,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            method=method,
        )
        try:
            with urlopen(request, timeout=15) as response:
                data = response.read().decode("utf-8")
        except HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Mercado Pago rechazó la solicitud (HTTP {error.code}): {detail[:500]}",
            ) from error
        except URLError as error:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"No se pudo conectar con Mercado Pago: {error.reason}",
            ) from error
        try:
            return json.loads(data)
        except json.JSONDecodeError as error:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Mercado Pago devolvió una respuesta inválida.",
            ) from error
