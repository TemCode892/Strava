"use client";

import { useEffect, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { ActivityRoutePreview } from "../components/ActivityRoutePreview";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import { apiRequestWithRetry, getApiBaseUrl } from "../lib/api";
import type { Activity } from "../types/app";

interface PublicAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad: string | null;
  biografia: string | null;
  foto_url: string | null;
}

interface PublicStats {
  total_actividades: number;
  distancia_total_km: number;
  tiempo_total_horas: number;
  desnivel_total_metros: number;
}

interface ApiActivity {
  id: number;
  usuario_id: number;
  titulo: string;
  descripcion?: string | null;
  tipo_deporte: string;
  distancia_metros: number;
  duracion_segundos: number;
  fecha_creacion: string;
  ruta_gps?: Activity["rutaGPS"];
  foto_url?: string | null;
  kudos_count?: number;
  comentarios_count?: number;
}

function mapActivity(row: ApiActivity): Activity {
  return {
    id: row.id,
    usuarioId: row.usuario_id,
    titulo: row.titulo,
    descripcion: row.descripcion || "",
    deporte: row.tipo_deporte,
    distanciaKm: row.distancia_metros / 1000,
    duracionSeg: row.duracion_segundos,
    fecha: row.fecha_creacion,
    foto: row.foto_url
      ? row.foto_url.startsWith("http") ? row.foto_url : `${getApiBaseUrl()}${row.foto_url}`
      : null,
    kudos: row.kudos_count || 0,
    comentariosCount: row.comentarios_count || 0,
    rutaGPS: row.ruta_gps || null,
  };
}

export function PublicAthletePage({ athleteId }: { athleteId: number }) {
  const { authenticated, profile, followedIds, toggleFollow, reportError } = useAppState();
  const [loadedProfile, setLoadedProfile] = useState<{ athleteId: number; athlete: PublicAthlete | null } | null>(null);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [busy, setBusy] = useState(false);
  const loading = loadedProfile?.athleteId !== athleteId;
  const athlete = loadedProfile?.athleteId === athleteId ? loadedProfile.athlete : null;
  const following = followedIds.includes(athleteId);

  useEffect(() => {
    let active = true;
    void Promise.all([
      apiRequestWithRetry<PublicAthlete>(`/api/usuarios/${athleteId}`, null, {}, { attempts: 2, timeoutMs: 20000 }),
      apiRequestWithRetry<PublicStats>(`/api/usuarios/${athleteId}/estadisticas`, null, {}, { attempts: 2, timeoutMs: 20000 }),
      apiRequestWithRetry<ApiActivity[]>(`/api/actividades/usuario/${athleteId}`, null, {}, { attempts: 2, timeoutMs: 20000 }),
    ]).then(([athleteResult, statsResult, activityRows]) => {
      if (!active) return;
      setLoadedProfile({ athleteId, athlete: athleteResult });
      setStats(statsResult);
      setActivities(activityRows.map(mapActivity));
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadedProfile({ athleteId, athlete: null });
      reportError(error instanceof Error ? `No se pudo cargar el perfil público: ${error.message}` : "No se pudo cargar el perfil público.");
    });
    return () => { active = false; };
  }, [athleteId, reportError]);

  const follow = async () => {
    if (!authenticated || profile?.id === athleteId || busy) return;
    setBusy(true);
    try {
      await toggleFollow(athleteId);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="public-profile-page"><p>Cargando perfil…</p></main>;
  if (!athlete) return <main className="public-profile-page"><EmptyState title="Perfil no disponible" text="El enlace puede ser incorrecto o la cuenta ya no existe." /></main>;

  const photo = athlete.foto_url
    ? athlete.foto_url.startsWith("http") ? athlete.foto_url : `${getApiBaseUrl()}${athlete.foto_url}`
    : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <main className="public-profile-page">
      <PageTitle title="Perfil de atleta" subtitle="Perfil público compartido mediante QR." />
      <section className="dark-card public-athlete-card">
        <div className="public-athlete-avatar">{photo
          ? <img src={photo} alt={`Foto de ${athlete.nombre}`} />
          : athlete.nombre.slice(0, 1).toUpperCase()}</div>
        <h1>{athlete.nombre} {athlete.apellido}</h1>
        <p>{athlete.ciudad || "Comunidad Kino"}</p>
        {athlete.biografia && <p>{athlete.biografia}</p>}
        {stats && <div className="profile-metric-grid">
          <div><strong>{stats.total_actividades}</strong><span>Actividades</span></div>
          <div><strong>{stats.distancia_total_km.toFixed(1)} km</strong><span>Distancia total</span></div>
          <div><strong>{stats.desnivel_total_metros.toFixed(0)} m</strong><span>Desnivel</span></div>
        </div>}
        {profile?.id === athleteId ? <span>Este es tu perfil.</span> : authenticated ? (
          <button type="button" className={following ? "button-outline" : "button-primary"} disabled={busy} onClick={() => void follow()}>
            {following ? <><Users size={15} /> Siguiendo</> : <><UserPlus size={15} /> Seguir atleta</>}
          </button>
        ) : <p>Inicia sesión en la aplicación para seguir a este atleta.</p>}
      </section>
      <section>
        <h2 className="section-heading">Actividades</h2>
        {activities.length === 0 ? <EmptyState title="Todavía no hay actividades" text="Cuando este atleta registre una actividad aparecerá aquí." /> : (
          <div className="page-stack compact-stack">
            {activities.map((activity) => {
              const activityDay = new Date(activity.fecha);
              activityDay.setHours(0, 0, 0, 0);
              const planned = activityDay > today;
              return (
                <article className="dark-card own-activity-row" key={activity.id}>
                  <strong>{activity.titulo} {planned && <span className="planned-badge">Planificado</span>}</strong>
                  <span>{activity.deporte} · {new Date(activity.fecha).toLocaleDateString("es-AR")}</span>
                  <b>{activity.distanciaKm.toFixed(2)} km · {Math.round(activity.duracionSeg / 60)} min</b>
                  {activity.foto && <img className="public-activity-photo" src={activity.foto} alt={`Foto de ${activity.titulo}`} />}
                  <ActivityRoutePreview activity={activity} />
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
