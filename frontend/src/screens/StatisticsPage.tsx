"use client";

import { useMemo, useState } from "react";
import { Bike, Footprints, Waves } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";

type StatsSport = "Correr/caminar" | "Ciclismo" | "Natación";

const sportNames: Record<StatsSport, string[]> = {
  "Correr/caminar": ["correr", "caminata", "senderismo", "carrera-montana"],
  Ciclismo: ["ciclismo", "mtb", "gravel"],
  Natación: ["natacion"],
};

export function StatisticsPage({ onBack }: { onBack: () => void }) {
  const { ownActivities } = useAppState();
  const [sport, setSport] = useState<StatsSport>("Correr/caminar");
  const rows = useMemo(() => ownActivities.filter((activity) => sportNames[sport].includes(activity.deporte)), [ownActivities, sport]);
  const distance = rows.reduce((sum, activity) => sum + activity.distanciaKm, 0);
  const yearRows = rows.filter((activity) => new Date(activity.fecha).getFullYear() === new Date().getFullYear());
  const yearDistance = yearRows.reduce((sum, activity) => sum + activity.distanciaKm, 0);
  const firstActivity = rows.length ? Math.min(...rows.map((activity) => Date.parse(activity.fecha))) : 0;
  const lastActivity = rows.length ? Math.max(...rows.map((activity) => Date.parse(activity.fecha))) : 0;
  const trackedWeeks = rows.length ? Math.max(1, Math.ceil((lastActivity - firstActivity) / 604_800_000) + 1) : 1;
  const TabIcon = sport === "Ciclismo" ? Bike : sport === "Natación" ? Waves : Footprints;

  return (
    <div className="page-stack">
      <PageTitle title="Estadísticas" subtitle="Tu progreso, basado en tus actividades." onBack={onBack} />
      <div className="segmented-control stats-tabs">
        {(["Correr/caminar", "Ciclismo", "Natación"] as StatsSport[]).map((item) => <button key={item} type="button" className={sport === item ? "selected" : ""} onClick={() => setSport(item)}>{item}</button>)}
      </div>
      <div className="stats-summary-card"><TabIcon size={20} /><span>{sport}</span><strong>{yearDistance.toFixed(1)} {sport === "Natación" ? "km" : "km"}</strong></div>
      <section className="dark-card">
        <p className="eyebrow">PROMEDIO ACTIVIDAD SEMANAL</p>
        <div className="stat-large">{(distance / trackedWeeks).toFixed(1)} <small>km</small></div>
        <p className="subtle-copy">Promedio calculado con tus datos registrados.</p>
      </section>
      <section className="dark-card">
        <p className="eyebrow">EN LO QUE VA DEL AÑO</p>
        <div className="stats-row"><span>Actividades</span><strong>{yearRows.length}</strong></div>
        <div className="stats-row"><span>Distancia</span><strong>{sport === "Natación" ? `${Math.round(yearDistance * 1000)} m` : `${yearDistance.toFixed(1)} km`}</strong></div>
        <div className="stats-row"><span>Tiempo</span><strong>{Math.floor(yearRows.reduce((sum, activity) => sum + activity.duracionSeg, 0) / 3600)} h</strong></div>
      </section>
      <section className="dark-card">
        <p className="eyebrow">TODOS LOS TIEMPOS</p>
        <div className="stats-row"><span>{sport === "Natación" ? "Nados" : "Actividades"}</span><strong>{rows.length}</strong></div>
        <div className="stats-row"><span>{sport === "Natación" ? "Distancia nadada" : "Distancia"}</span><strong>{sport === "Natación" ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1)} km`}</strong></div>
      </section>
      {sport !== "Natación" && (
        <section className="dark-card">
          <p className="eyebrow">MEJORES TIEMPOS ESTIMADOS</p>
          {["400 m", "1 km", "5 km", "10 km", "Media maratón"].map((label) => <div className="stats-row" key={label}><span>{label}</span><strong>Sin datos</strong></div>)}
        </section>
      )}
      {rows.length === 0 && <EmptyState title="Tus estadísticas empiezan en cero" text="Cuando registres actividades, los resúmenes se actualizarán aquí." />}
    </div>
  );
}
