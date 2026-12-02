"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight, Flame, MapPin } from "lucide-react";
import { EmptyState, PageTitle, SectionTitle } from "../components/Ui";
import { ActivityRoutePreview } from "../components/ActivityRoutePreview";
import { useAppState } from "../context/AppStateContext";
import type { Activity, ScreenId } from "../types/app";

interface CommunityChallenge {
  id: number;
  nombre: string;
  descripcion: string | null;
  fecha_inicio: string;
  fecha_fin: string;
}

function weekStart(value: Date): Date {
  const start = new Date(value);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

function activityDate(value: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function ActivityCard({
  activity,
  authorName,
  authorPhoto,
  onOpenAthlete,
}: {
  activity: Activity;
  authorName: string;
  authorPhoto?: string | null;
  onOpenAthlete: () => void;
}) {
  const planned = new Date(activity.fecha).setHours(0, 0, 0, 0) > new Date().setHours(0, 0, 0, 0);
  return (
    <article className="activity-card">
      <div className="activity-author">
        <button type="button" className="activity-author-profile" onClick={onOpenAthlete}>
          <div className="avatar">{authorPhoto ? <img src={authorPhoto} alt="" /> : authorName.slice(0, 1).toUpperCase()}</div>
          <span className="activity-author-copy">
            <strong>{authorName}</strong>
            <span>{activityDate(activity.fecha)} · {activity.deporte}</span>
          </span>
        </button>
        <MapPin size={16} className="muted-icon" />
      </div>
      <h3>{activity.titulo} {planned && <span className="planned-badge">Planificado</span>}</h3>
      {activity.descripcion && <p className="activity-description">{activity.descripcion}</p>}
      <div className="activity-stats">
        <div><span>Distancia</span><strong>{activity.distanciaKm.toFixed(2)} km</strong></div>
        <div><span>Ritmo</span><strong>{activity.distanciaKm > 0 ? `${(activity.duracionSeg / 60 / activity.distanciaKm).toFixed(1)} min/km` : "—"}</strong></div>
        <div><span>Duración</span><strong>{formatDuration(activity.duracionSeg)}</strong></div>
      </div>
      <div className="private-map">
        {activity.foto
          ? <div role="img" aria-label={`Foto de ${activity.titulo}`} className="activity-photo" style={{ backgroundImage: `url("${activity.foto}")` }} />
          : (activity.rutaGPS?.length || 0) >= 2
            ? <div className="activity-map-empty"><MapPin size={16} /><span>Recorrido GPS disponible.</span></div>
          : <div className="activity-map-empty"><MapPin size={16} /><span>Esta actividad no incluye un trazado GPS.</span></div>}
      </div>
      <ActivityRoutePreview activity={activity} />
      <div className="activity-actions">
        <span>👍 {activity.kudos}</span>
        <span>💬 {activity.comentariosCount}</span>
      </div>
    </article>
  );
}

export function HomePage({ navigate, onRecord, onOpenAthlete }: {
  navigate: (screen: ScreenId) => void;
  onRecord: () => void;
  onOpenAthlete: (athleteId: number) => void;
}) {
  const { profile, ownActivities, activities, athletes, followedIds, followerIds, requestApi, reportError } = useAppState();
  const [challenges, setChallenges] = useState<CommunityChallenge[]>([]);
  const activeWeeks = new Set(ownActivities.map((activity) => weekStart(new Date(activity.fecha)).getTime()));
  const cursor = weekStart(new Date());
  let streak = 0;
  while (activeWeeks.has(cursor.getTime())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  useEffect(() => {
    let active = true;
    requestApi<CommunityChallenge[]>("/api/retos")
      .then((rows) => { if (active) setChallenges(rows); })
      .catch((error: unknown) => reportError(error instanceof Error ? `No se pudieron cargar los retos: ${error.message}` : "No se pudieron cargar los retos."))
    ;
    return () => { active = false; };
  }, [requestApi, reportError]);
  const feed = activities.filter((activity) => followedIds.includes(activity.usuarioId) || activity.usuarioId !== profile?.id);

  return (
    <div className="page-stack">
      <PageTitle title="Inicio" subtitle="Tu actividad, tu comunidad." action={
        <button type="button" className="button-outline compact" onClick={() => navigate("premium")}>Ver Premium</button>
      } />

      <section className="streak-card">
        <div className="streak-heading">
          <div><span className="eyebrow">TU SERIE</span><h2><Flame size={20} /> {streak} {streak === 1 ? "semana" : "semanas"}</h2></div>
          <button type="button" className="text-action" onClick={() => navigate("calendario")}>Ver calendario <ChevronRight size={15} /></button>
        </div>
        <p>{streak ? "¡Buen comienzo! Mantén el movimiento esta semana." : "Empieza tu serie registrando una actividad."}</p>
        <button type="button" className="button-primary" onClick={onRecord}>Registrar ahora</button>
      </section>

      <section className="promo-card">
        <div className="promo-badge">NUEVO</div>
        <div className="promo-symbol">S</div>
        <p className="eyebrow">TU PROGRESO</p>
        <h2>Revisa cómo evolucionan tus actividades.</h2>
        <p>Consulta tus distancias, tiempos y semanas activas con tus registros.</p>
        <button type="button" className="button-primary" onClick={() => navigate("estadisticas")}>Ver estadísticas</button>
      </section>

      <section>
        <SectionTitle action="Buscar atletas" onAction={() => navigate("buscar")}>Comunidad</SectionTitle>
        <div className="community-strip">
          <button type="button" onClick={() => navigate("seguidores")}><strong>{followerIds.length}</strong><span>Seguidores</span></button>
          <button type="button" onClick={() => navigate("siguiendo")}><strong>{followedIds.length}</strong><span>Siguiendo</span></button>
          <button type="button" className="button-outline compact" onClick={() => navigate("buscar")}>Encontrar amigos</button>
        </div>
      </section>

      <section>
        <SectionTitle action="Ver grupos" onAction={() => navigate("grupos")}>Retos para descubrir</SectionTitle>
        {challenges[0] ? (
          <button type="button" className="challenge-mini" onClick={() => navigate("grupos")}>
            <span className="challenge-icon">🏅</span>
            <div><strong>{challenges[0].nombre}</strong><p>{challenges[0].descripcion || "Reto creado por la comunidad."}</p></div>
            <ChevronRight size={18} />
          </button>
        ) : <EmptyState title="Aún no hay retos publicados" text="Crea o descubre un reto para entrenar con otras personas." action="Explorar retos" onAction={() => navigate("grupos")} />}
      </section>

      <section>
        <SectionTitle>Actividad de la comunidad</SectionTitle>
        {feed.length === 0 ? (
          <EmptyState
            title="Tu feed está esperando"
            text="Sigue a otras personas para ver sus actividades. Tus entrenamientos aparecerán aquí cuando los registres."
            action="Buscar personas"
            onAction={() => navigate("buscar")}
          />
        ) : (
          <div className="page-stack compact-stack">
            {feed.slice(0, 12).map((activity) => {
              const athlete = athletes.find((item) => item.id === activity.usuarioId);
              return <ActivityCard
                key={activity.id}
                activity={activity}
                authorName={athlete ? `${athlete.nombre} ${athlete.apellido}`.trim() : "Atleta de la comunidad"}
                authorPhoto={athlete?.foto}
                onOpenAthlete={() => onOpenAthlete(activity.usuarioId)}
              />;
            })}
          </div>
        )}
      </section>

      <button type="button" className="soft-link" onClick={() => navigate("calendario")}><CalendarDays size={16} /> Revisa tu calendario <ChevronRight size={16} /></button>
    </div>
  );
}
