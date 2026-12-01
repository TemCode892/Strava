"use client";

import { Award, Bike, Flame, Footprints, Medal, Waves } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";

const trophyList = [
  { title: "Primeros pasos", detail: "Registra tu primera actividad.", icon: Footprints, progress: "0 / 1" },
  { title: "Racha de 4 semanas", detail: "Mantén tu serie durante cuatro semanas.", icon: Flame, progress: "0 / 4 semanas" },
  { title: "Kilómetros compartidos", detail: "Suma 100 km en actividades.", icon: Medal, progress: "0 / 100 km" },
  { title: "Ciclista constante", detail: "Registra 10 actividades de ciclismo.", icon: Bike, progress: "0 / 10" },
  { title: "Aguas abiertas", detail: "Completa tu primera actividad de natación.", icon: Waves, progress: "0 / 1" },
];

export function TrophiesPage({ onBack }: { onBack: () => void }) {
  const { ownActivities } = useAppState();
  const distance = ownActivities.reduce((sum, item) => sum + item.distanciaKm, 0);
  const firstActivity = ownActivities.length > 0;
  return (
    <div className="page-stack">
      <PageTitle title="Todos los trofeos" subtitle="Insignias desbloqueadas y próximas metas." onBack={onBack} />
      {firstActivity && <section className="dark-card trophy-earned"><Award /><div><strong>Primeros pasos</strong><span>Desbloqueado con tu primera actividad.</span></div></section>}
      {!firstActivity && <EmptyState title="0 trofeos desbloqueados" text="Tus insignias aparecerán aquí a medida que registres actividades." />}
      <div className="page-stack compact-stack">
        {trophyList.filter((item) => !(firstActivity && item.title === "Primeros pasos")).map((item) => {
          const Icon = item.icon;
          const progress = item.title === "Kilómetros compartidos" ? `${distance.toFixed(1)} / 100 km` : item.progress;
          return <article className="dark-card trophy-row" key={item.title}><span className="trophy-badge locked"><Icon /></span><div><h3>{item.title}</h3><p>{item.detail}</p><small>{progress}</small></div></article>;
        })}
      </div>
    </div>
  );
}
