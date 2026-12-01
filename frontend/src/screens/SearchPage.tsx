"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, MapPin, Search, UserPlus, Users } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { QRCodeSVG } from "qrcode.react";
import { PaginationControls } from "../components/PaginationControls";
import { EmptyState, PageTitle } from "../components/Ui";
import { SPORTS } from "../data/fixtures";
import { useAppState } from "../context/AppStateContext";
import { getApiBaseUrl } from "../lib/api";
import type { ScreenId, SportId } from "../types/app";

type SearchSection = "Amigos" | "Clubes";
type FriendSection = "Sugerido" | "Contactos" | "Código QR";
const PAGE_SIZE = 4;

interface ApiClub {
  id: number;
  nombre: string;
  descripcion: string | null;
  ciudad: string | null;
  tipo_deporte: SportId;
  total_miembros: number;
}

export function SearchPage({ onBack, navigate }: { onBack: () => void; navigate: (screen: ScreenId) => void }) {
  const { profile, athletes, followedIds, toggleFollow, reportError, requestApi } = useAppState();
  const [section, setSection] = useState<SearchSection>("Amigos");
  const [friendSection, setFriendSection] = useState<FriendSection>("Sugerido");
  const [query, setQuery] = useState("");
  const [clubSport, setClubSport] = useState<SportId | "todos">("todos");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [clubs, setClubs] = useState<ApiClub[]>([]);
  const [joinedClubIds, setJoinedClubIds] = useState<number[]>([]);
  const publicProfileUrl = useMemo(() => {
    if (!profile || typeof window === "undefined") return null;
    const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const baseUrl = configuredAppUrl || getApiBaseUrl() || (Capacitor.isNativePlatform() ? "" : window.location.origin);
    return baseUrl ? `${baseUrl.replace(/\/$/, "")}/?atleta=${profile.id}` : null;
  }, [profile]);
  const loadClubs = useCallback(async (isActive: () => boolean = () => true) => {
    const [clubRows, membershipRows] = await Promise.all([
      requestApi<ApiClub[]>("/api/clubes"),
      requestApi<number[]>("/api/clubes/mis-membresias"),
    ]);
    if (!isActive()) return;
    setClubs(clubRows);
    setJoinedClubIds(membershipRows);
  }, [requestApi]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadClubs(() => active).catch((error: unknown) => {
        if (active) reportError(error instanceof Error ? error.message : "No se pudieron cargar los clubes.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadClubs, reportError]);

  const suggestions = useMemo(() => athletes.filter((athlete) =>
    athlete.id !== profile?.id && !followedIds.includes(athlete.id)
      && `${athlete.nombre} ${athlete.apellido} ${athlete.ciudad} ${athlete.id} @atleta-${athlete.id}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  ), [athletes, followedIds, profile?.id, query]);
  const contacts = useMemo(() => athletes.filter((athlete) =>
    followedIds.includes(athlete.id)
      && `${athlete.nombre} ${athlete.apellido} ${athlete.ciudad} ${athlete.id} @atleta-${athlete.id}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  ), [athletes, followedIds, query]);
  const clubResults = clubs.filter((club) =>
    (clubSport === "todos" || club.tipo_deporte === clubSport)
      && `${club.nombre} ${club.ciudad || ""} ${club.descripcion || ""}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const currentItems = section === "Clubes"
    ? clubResults
    : friendSection === "Contactos"
      ? contacts
      : suggestions;
  const pageCount = Math.ceil(currentItems.length / PAGE_SIZE);
  const visibleItems = currentItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const follow = async (id: number) => {
    setBusyId(id);
    try {
      await toggleFollow(id);
      setPage(1);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title="Buscar" subtitle="Encuentra personas y clubes." onBack={onBack} />
      <div className="segmented-control">
        {(["Amigos", "Clubes"] as SearchSection[]).map((item) => <button type="button" className={section === item ? "selected" : ""} key={item} onClick={() => { setSection(item); setPage(1); setQuery(""); }}>{item}</button>)}
      </div>

      <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={section === "Clubes" ? "Encuentra un club..." : "Buscar en Strava"} /></label>

      {section === "Amigos" && (
        <div className="segmented-control small-tabs">
          {(["Sugerido", "Contactos", "Código QR"] as FriendSection[]).map((item) => <button type="button" className={friendSection === item ? "selected" : ""} key={item} onClick={() => { setFriendSection(item); setPage(1); }}>{item}</button>)}
        </div>
      )}

      {section === "Clubes" && (
        <div className="chip-row">
          <label className="filter-select">Deporte<select value={clubSport} onChange={(event) => { setClubSport(event.target.value as SportId | "todos"); setPage(1); }}><option value="todos">Todos</option>{SPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        </div>
      )}

      {section === "Amigos" && friendSection === "Código QR" && (
        <section className="qr-card">
          <h2>Tu código de atleta</h2>
          <strong className="athlete-code">@atleta-{profile?.id ?? "—"}</strong>
          <p>Escanéalo para abrir tu perfil público y encontrarte en la aplicación.</p>
          {publicProfileUrl ? (
            <div className="athlete-qr"><QRCodeSVG value={publicProfileUrl} size={208} level="M" title={`Perfil de ${profile?.nombre || "atleta"}`} /></div>
          ) : (
            <p className="muted-panel">Configura NEXT_PUBLIC_APP_URL con la dirección pública de la aplicación para generar un enlace escaneable desde el APK.</p>
          )}
          <button type="button" className="button-outline" onClick={() => {
            if (!publicProfileUrl) {
              reportError("Configura la URL pública de la aplicación antes de copiar el enlace.");
              return;
            }
            if (!navigator.clipboard) {
              reportError("El portapapeles no está disponible en este navegador.");
              return;
            }
            navigator.clipboard.writeText(publicProfileUrl).catch((error: unknown) => {
              reportError(error instanceof Error ? `No se pudo copiar el enlace: ${error.message}` : "No se pudo copiar el enlace.");
            });
          }}>Copiar enlace de perfil</button>
        </section>
      )}

      {section === "Amigos" && friendSection !== "Código QR" && (
        <section>
          <p className="eyebrow">{friendSection === "Sugerido" ? "PERSONAS QUE QUIZÁS CONOZCAS" : "TUS CONTACTOS"}</p>
          {visibleItems.length === 0 ? (
            <EmptyState
              title={friendSection === "Contactos" ? "Todavía no tienes contactos" : "No encontramos atletas"}
              text={friendSection === "Contactos" ? "Sigue a personas para agregarlas a tus contactos." : "Cuando haya más atletas disponibles aparecerán aquí."}
              action={friendSection === "Contactos" ? "Agregar contactos" : undefined}
              onAction={() => setFriendSection("Sugerido")}
            />
          ) : (
            <div className="page-stack compact-stack">
              {visibleItems.map((athlete) => {
                if (!("apellido" in athlete)) return null;
                return (
                  <article className="dark-card person-row" key={athlete.id}>
                    <div className="avatar">{athlete.nombre.slice(0, 1)}</div>
                    <div className="person-copy"><strong>{athlete.nombre} {athlete.apellido}</strong><span>{athlete.ciudad || "Comunidad Strava"}</span></div>
                    {friendSection === "Contactos"
                      ? <button className="button-outline compact" type="button" onClick={() => navigate("mensajes")}>Mensaje</button>
                      : <button className="button-primary compact" type="button" disabled={busyId === athlete.id} onClick={() => void follow(athlete.id)}><UserPlus size={14} /> Seguir</button>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {section === "Clubes" && (
        <section>
          {visibleItems.length === 0 ? <EmptyState title="No hay clubes con ese filtro" text="Prueba con otra búsqueda o deporte." /> : (
            <div className="page-stack compact-stack">
              {visibleItems.map((club) => {
                if (!("total_miembros" in club)) return null;
                const joined = joinedClubIds.includes(club.id);
                return (
                  <article className="dark-card club-card" key={club.id}>
                    <div className="club-avatar"><Users size={20} /></div>
                    <div className="club-copy"><h3>{club.nombre}</h3><p><MapPin size={13} /> {club.ciudad || "Ubicación no indicada"} · {club.total_miembros.toLocaleString("es-AR")} miembros</p><p>{club.descripcion || "Club creado por un atleta."}</p></div>
                    <button className={joined ? "button-outline compact" : "button-primary compact"} type="button" onClick={() => {
                      void requestApi(`/api/clubes/${club.id}/membresia`, { method: "POST" })
                        .then(() => loadClubs())
                        .catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudo actualizar la membresía."));
                    }}>{joined ? <><Check size={14} /> Unido</> : "Unirse"}</button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!(section === "Amigos" && friendSection === "Código QR") && <PaginationControls page={page} pageCount={pageCount} onChange={setPage} />}
    </div>
  );
}
