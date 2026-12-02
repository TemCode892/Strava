"use client";

import { useState } from "react";
import { Lock, X } from "lucide-react";

export function PremiumLockAction({
  feature,
  onUpgrade,
}: {
  feature: string;
  onUpgrade: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="premium-lock-action" onClick={() => setOpen(true)}>
        <Lock size={15} /> <span>Premium</span>
      </button>
      {open && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="bottom-sheet premium-gate-sheet" role="dialog" aria-modal="true" aria-labelledby="premium-gate-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-top"><div className="sheet-handle" /><button type="button" className="icon-button" aria-label="Cerrar" onClick={() => setOpen(false)}><X size={18} /></button></div>
            <span className="premium-gate-label"><Lock size={14} /> KINO PREMIUM</span>
            <h2 id="premium-gate-title">{feature}</h2>
            <p>Esta función está disponible para usuarios Kino Premium. Activa la prueba gratis desde el checkout seguro para desbloquearla.</p>
            <button type="button" className="button-primary" onClick={() => { setOpen(false); onUpgrade(); }}>Activar prueba Premium</button>
          </section>
        </div>
      )}
    </>
  );
}

export function PremiumRequiredPage({
  feature,
  onBack,
  onUpgrade,
}: {
  feature: string;
  onBack: () => void;
  onUpgrade: () => void;
}) {
  return (
    <section className="dark-card premium-required-card">
      <span className="premium-gate-label"><Lock size={14} /> KINO PREMIUM</span>
      <h2>{feature}</h2>
      <p>Activa Kino Premium para acceder a esta herramienta. La prueba se inicia en el checkout seguro de Mercado Pago.</p>
      <div className="premium-required-actions">
        <button type="button" className="button-primary" onClick={onUpgrade}>Activar prueba Premium</button>
        <button type="button" className="button-outline" onClick={onBack}>Volver</button>
      </div>
    </section>
  );
}
