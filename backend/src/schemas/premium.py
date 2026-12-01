from pydantic import BaseModel


class ProveedorPago(BaseModel):
    id: str
    nombre: str
    disponible: bool
    detalle: str


class PlanPremiumRespuesta(BaseModel):
    precio_mensual_ars: int
    dias_prueba: int
    proveedores: list[ProveedorPago]


class SolicitudCheckoutPremium(BaseModel):
    proveedor: str


class CheckoutPremiumRespuesta(BaseModel):
    proveedor: str
    url_checkout: str
    estado: str


class EstadoPremiumRespuesta(BaseModel):
    activo: bool
    proveedor: str | None = None
    estado: str | None = None
    precio_mensual_ars: int
    dias_prueba: int
