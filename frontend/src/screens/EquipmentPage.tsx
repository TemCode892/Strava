"use client";

import { useState, type FormEvent } from "react";
import { Bike, Plus, Trash2 } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import type { Equipment as EquipmentItem } from "../types/app";

export function EquipmentPage({ onBack }: { onBack: () => void }) {
  const { equipment, addEquipment, removeEquipment, reportError } = useAppState();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tipo: "zapatillas" as EquipmentItem["type"],
    nombre: "",
    marca: "",
    modelo: "",
    distancia_maxima_km: 800,
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await addEquipment(form);
      setDialogOpen(false);
      setForm({ tipo: "zapatillas", nombre: "", marca: "", modelo: "", distancia_maxima_km: 800 });
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo agregar el equipamiento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title="Tu equipamiento" subtitle="Controla el uso de calzado y bicicleta." onBack={onBack} action={<button className="icon-button" type="button" aria-label="Agregar equipamiento" onClick={() => setDialogOpen(true)}><Plus size={20} /></button>} />
      {equipment.length === 0 ? (
        <EmptyState title="Aún no tienes equipamiento" text="Agrega el calzado o la bicicleta para controlar la distancia y el uso." action="Agregar equipamiento" onAction={() => setDialogOpen(true)} />
      ) : (
        <div className="page-stack compact-stack">
          {equipment.map((item) => {
            const wear = item.maxDistanceKm > 0 ? Math.min(100, (item.distanceKm / item.maxDistanceKm) * 100) : 0;
            return (
              <article className="dark-card equipment-card" key={item.id}>
                <div className="equipment-icon">{item.type === "bicicleta" ? <Bike /> : "👟"}</div>
                <div className="equipment-copy"><h3>{item.name}</h3><p>{item.brand} {item.model} · {item.type}</p><div className="wear-track"><span style={{ width: `${wear}%` }} /></div><small>{item.distanceKm.toFixed(1)} / {item.maxDistanceKm.toFixed(0)} km</small></div>
                <button type="button" className="icon-button danger-icon" aria-label={`Eliminar ${item.name}`} onClick={() => void removeEquipment(item.id)}><Trash2 size={17} /></button>
              </article>
            );
          })}
        </div>
      )}
      {dialogOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setDialogOpen(false)}>
          <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="equipment-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-handle" /><h2 id="equipment-title">Agregar equipamiento</h2>
            <form className="auth-form" onSubmit={(event) => void submit(event)}>
              <label>Tipo<select value={form.tipo} onChange={(event) => setForm({ ...form, tipo: event.target.value as EquipmentItem["type"] })}><option value="zapatillas">Calzado</option><option value="bicicleta">Bicicleta</option><option value="reloj">Reloj</option><option value="otro">Otro</option></select></label>
              <label>Nombre<input required minLength={2} value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} placeholder="Ej. Zapatillas de entrenamiento" /></label>
              <div className="form-grid"><label>Marca<input required value={form.marca} onChange={(event) => setForm({ ...form, marca: event.target.value })} /></label><label>Modelo<input required value={form.modelo} onChange={(event) => setForm({ ...form, modelo: event.target.value })} /></label></div>
              <label>Distancia máxima (km)<input required type="number" min={1} value={form.distancia_maxima_km} onChange={(event) => setForm({ ...form, distancia_maxima_km: Number(event.target.value) })} /></label>
              <button type="submit" className="button-primary" disabled={saving}>{saving ? "Guardando…" : "Agregar equipamiento"}</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
