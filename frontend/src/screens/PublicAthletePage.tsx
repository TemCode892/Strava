"use client";

import { useEffect, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import { apiRequest } from "../lib/api";

interface PublicAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad: string | null;
  biografia: string | null;
}

export function PublicAthletePage({ athleteId }: { athleteId: number }) {
  const { authenticated, profile, followedIds, toggleFollow, reportError } = useAppState();
  const [loadedProfile, setLoadedProfile] = useState<{ athleteId: number; athlete: PublicAthlete | null } | null>(null);
  const loading = loadedProfile?.athleteId !== athleteId;
  const athlete = loadedProfile?.athleteId === athleteId ? loadedProfile.athlete : null;
  const following = followedIds.includes(athleteId);

  useEffect(() => {
    let active = true;
    apiRequest<PublicAthlete>(`/api/usuarios/${athleteId}`)
      .then((result) => {
        if (active) setLoadedProfile({ athleteId, athlete: result });
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadedProfile({ athleteId, athlete: null });
          reportError(error instanceof Error ? `No se pudo cargar el perfil: ${error.message}` : "No se pudo cargar el perfil.");
        }
      });
    return () => { active = false; };
  }, [athleteId, reportError]);

  const follow = async () => {
    if (!authenticated || profile?.id === athleteId) return;
    try {
      await toggleFollow(athleteId);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar el seguimiento.");
    }
  };

  if (loading) return <main className="public-profile-page"><p>Cargando perfil…</p></main>;
  if (!athlete) return <main className="public-profile-page"><EmptyState title="Perfil no disponible" text="El enlace puede ser incorrecto o la cuenta ya no existe." /></main>;

  return (
    <main className="public-profile-page">
      <PageTitle title="Perfil de atleta" subtitle="Perfil público compartido mediante QR." />
      <section className="dark-card public-athlete-card">
        <div className="avatar">{athlete.nombre.slice(0, 1).toUpperCase()}</div>
        <h1>{athlete.nombre} {athlete.apellido}</h1>
        <p>{athlete.ciudad || "Comunidad Strava"}</p>
        {athlete.biografia && <p>{athlete.biografia}</p>}
        {profile?.id === athleteId ? <span>Este es tu perfil.</span> : authenticated ? (
          <button type="button" className={following ? "button-outline" : "button-primary"} onClick={() => void follow()}>
            {following ? <><Users size={15} /> Siguiendo</> : <><UserPlus size={15} /> Seguir atleta</>}
          </button>
        ) : <p>Inicia sesión en la aplicación para seguir a este atleta.</p>}
      </section>
    </main>
  );
}
