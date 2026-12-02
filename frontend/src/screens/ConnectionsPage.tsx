"use client";

import { useEffect, useMemo, useState } from "react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import type { Athlete } from "../types/app";

interface ApiAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad: string | null;
  biografia: string | null;
  foto_url: string | null;
}

export function ConnectionsPage({
  mode,
  onBack,
  onOpenAthlete,
}: {
  mode: "seguidores" | "siguiendo";
  onBack: () => void;
  onOpenAthlete: (athleteId: number) => void;
}) {
  const { athletes, followedIds, followerIds, requestApi, reportError } = useAppState();
  const ids = mode === "seguidores" ? followerIds : followedIds;
  const [additionalAthletes, setAdditionalAthletes] = useState<Athlete[]>([]);
  const [resolvedIds, setResolvedIds] = useState<number[]>([]);
  const loaded = useMemo(() => new Set([...athletes, ...additionalAthletes].map((athlete) => athlete.id)), [additionalAthletes, athletes]);
  const pendingIds = useMemo(
    () => ids.filter((id) => !loaded.has(id) && !resolvedIds.includes(id)),
    [ids, loaded, resolvedIds],
  );
  const loading = pendingIds.length > 0;
  const visibleAthletes = useMemo(
    () => ids.map((id) => [...athletes, ...additionalAthletes].find((athlete) => athlete.id === id)).filter((athlete): athlete is Athlete => Boolean(athlete)),
    [additionalAthletes, athletes, ids],
  );

  useEffect(() => {
    let active = true;
    const missingIds = pendingIds;
    if (missingIds.length === 0) return;
    void Promise.allSettled(missingIds.map((id) => requestApi<ApiAthlete>(`/api/usuarios/${id}`)))
      .then((results) => {
        if (!active) return;
        const found: Athlete[] = [];
        results.forEach((result) => {
          if (result.status === "fulfilled") {
            found.push({
              id: result.value.id,
              nombre: result.value.nombre,
              apellido: result.value.apellido,
              ciudad: result.value.ciudad || "",
              biografia: result.value.biografia || "",
              esSeguido: followedIds.includes(result.value.id),
              foto: result.value.foto_url,
            });
          }
        });
        setAdditionalAthletes((current) => [...current.filter((item) => !found.some((next) => next.id === item.id)), ...found]);
        setResolvedIds((current) => [...new Set([...current, ...missingIds])]);
        const failed = results.some((result) => result.status === "rejected");
        if (failed) reportError("Algunos perfiles de la lista no se pudieron cargar. Intenta actualizar la pantalla.");
      })
      .catch((error: unknown) => {
        if (active) reportError(error instanceof Error ? error.message : "No se pudieron cargar los perfiles.");
      });
    return () => { active = false; };
  }, [followedIds, ids, loaded, pendingIds, reportError, requestApi]);

  return (
    <div className="page-stack">
      <PageTitle title={mode === "seguidores" ? "Seguidores" : "Siguiendo"} subtitle={mode === "seguidores" ? "Personas que siguen tu actividad." : "Personas a las que sigues."} onBack={onBack} />
      {visibleAthletes.length === 0 && !loading
        ? <EmptyState title={mode === "seguidores" ? "Todavía no tienes seguidores" : "Todavía no sigues a nadie"} text="Encuentra personas en Kino para conectar con tu comunidad." />
        : <div className="page-stack compact-stack">
          {visibleAthletes.map((athlete) => (
            <button type="button" className="dark-card person-row person-profile-button" key={athlete.id} onClick={() => onOpenAthlete(athlete.id)}>
              <div className="avatar">{athlete.foto ? <img src={athlete.foto} alt="" /> : athlete.nombre.slice(0, 1)}</div>
              <div className="person-copy"><strong>{athlete.nombre} {athlete.apellido}</strong><span>{athlete.ciudad || "Comunidad Kino"}</span></div>
            </button>
          ))}
          {loading && <p className="subtle-copy">Cargando algunos perfiles…</p>}
        </div>}
    </div>
  );
}
