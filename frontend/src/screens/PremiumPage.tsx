"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Bookmark, CheckCircle2, CreditCard, Map } from "lucide-react";
import { PageTitle, SectionTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";

interface PremiumPlan {
  precio_mensual_ars: number;
  dias_prueba: number;
  proveedores: { id: string; nombre: string; disponible: boolean; detalle: string }[];
}

interface PremiumStatus {
  activo: boolean;
  estado: string | null;
}

const benefits = [
  {
    icon: <Map size={19} />,
    title: "Planificación y publicación de rutas",
    description: "Calcula recorridos reales sobre OpenStreetMap y compártelos con la comunidad.",
  },
  {
    icon: <Bookmark size={19} />,
    title: "Tus rutas favoritas en la nube",
    description: "Guarda rutas de la comunidad y consúltalas desde tus dispositivos.",
  },
  {
    icon: <Activity size={19} />,
    title: "Estadísticas avanzadas",
    description: "Consulta resúmenes detallados basados en las actividades que registras.",
  },
];

export function PremiumPage({ onBack }: { onBack: () => void }) {
  const { requestApi, refreshPremiumStatus, reportError } = useAppState();
  const [plan, setPlan] = useState<PremiumPlan | null>(null);
  const [status, setStatus] = useState<PremiumStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadPlan = useCallback(async () => {
    const [planInfo, subscription] = await Promise.all([
      requestApi<PremiumPlan>("/api/premium/plan"),
      requestApi<PremiumStatus>("/api/premium/estado"),
    ]);
    setPlan(planInfo);
    setStatus(subscription);
    await refreshPremiumStatus(subscription);
  }, [refreshPremiumStatus, requestApi]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      loadPlan()
        .catch((error: unknown) => {
          if (active) reportError(error instanceof Error ? `No se pudo consultar Premium: ${error.message}` : "No se pudo consultar Premium.");
        })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadPlan, reportError]);

  const activateTrial = async () => {
    setBusy(true);
    try {
      const checkout = await requestApi<{ url_checkout: string }>("/api/premium/checkout", {
        method: "POST",
        body: { proveedor: "mercado_pago" },
      });
      window.location.assign(checkout.url_checkout);
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo iniciar el checkout: ${error.message}` : "No se pudo iniciar el checkout.");
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title="Kino Premium" subtitle="Prueba gratis y administra tu suscripción." onBack={onBack} />
      <section className="premium-hero">
        <span className="premium-eyebrow">KINO PREMIUM</span>
        <h2>Más herramientas para tu progreso</h2>
        <p>{plan ? `${plan.dias_prueba} días gratis y luego $${plan.precio_mensual_ars.toLocaleString("es-AR")} ARS por mes.` : "Consulta el precio al servidor."}</p>
        {status?.activo && <p className="premium-active"><CheckCircle2 size={16} /> Suscripción activa</p>}
      </section>
      <section>
        <SectionTitle>Beneficios</SectionTitle>
        <div className="premium-benefit-list">
          {benefits.map((benefit) => (
            <article className="dark-card premium-benefit" key={benefit.title}>
              <span className="premium-benefit-icon">{benefit.icon}</span>
              <div><h3>{benefit.title}</h3><p>{benefit.description}</p></div>
            </article>
          ))}
        </div>
      </section>
      <section className="premium-checkout">
        <h3>Prueba Premium gratis durante {plan?.dias_prueba ?? 7} días</h3>
        <p>Luego se cobrarán ${plan?.precio_mensual_ars.toLocaleString("es-AR") ?? "10.000"} ARS por mes. Mercado Pago procesa el pago en su checkout seguro; esta app no almacena datos de tarjeta.</p>
        <div className="payment-methods">
          {(plan?.proveedores || []).map((provider) => (
            <div className={`payment-method ${provider.disponible ? "payment-method-ready" : "payment-method-disabled"}`} key={provider.id}>
              <CreditCard size={16} />
              <div><strong>{provider.nombre}</strong><small>{provider.disponible ? "Débito" : provider.detalle}</small></div>
            </div>
          ))}
        </div>
        <button type="button" className="button-primary" disabled={busy || loading || status?.activo || !plan?.proveedores.some((provider) => provider.id === "mercado_pago" && provider.disponible)} onClick={() => void activateTrial()}>
          {busy ? "Conectando con Mercado Pago…" : status?.activo ? "Tu suscripción está activa" : `Activar prueba gratis de ${plan?.dias_prueba ?? 7} días`}
        </button>
        {!loading && plan && !plan.proveedores.some((provider) => provider.id === "mercado_pago" && provider.disponible) && <p className="subtle-copy">El administrador debe configurar las credenciales privadas de Mercado Pago en el backend para habilitar el checkout.</p>}
        <p className="payment-legal-note">MODO y Santander aparecerán como métodos de pago cuando se configuren sus cuentas comerciales y sus integraciones. No se aceptan tarjetas de crédito.</p>
      </section>
    </div>
  );
}
