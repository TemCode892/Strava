"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { MapPin, Plus, Users } from "lucide-react";
import { PaginationControls } from "../components/PaginationControls";
import { EmptyState, PageTitle, SectionTitle } from "../components/Ui";
import { SPORTS } from "../data/fixtures";
import { useAppState } from "../context/AppStateContext";
import type { ApiRequestOptions } from "../lib/api";
import type { SportId } from "../types/app";

type GroupTab = "Retos" | "Clubes" | "Eventos";
type ComposerKind = "club" | "reto" | "evento";
const PAGE_SIZE = 4;

interface ApiClub {
  id: number;
  nombre: string;
  descripcion: string | null;
  ciudad: string | null;
  tipo_deporte: SportId;
  privado: boolean;
  total_miembros: number;
}

interface ClubMember {
  usuario_id: number;
  nombre: string;
  apellido: string;
  foto_url: string | null;
}

interface ApiChallenge {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo_objetivo: "distancia_km" | "desnivel_metros" | "numero_actividades";
  meta_valor: number;
  tipo_deporte: SportId | null;
  fecha_inicio: string;
  fecha_fin: string;
  total_inscritos: number;
}

interface ApiEvent {
  id: number;
  titulo: string;
  descripcion: string | null;
  categoria: "club" | "race";
  tipo_deporte: SportId;
  fecha_inicio: string;
  ubicacion: string;
  ciudad: string | null;
  distancia_metros: number | null;
  total_participantes: number;
}

interface ChallengeProgress {
  reto_id: number;
  porcentaje_completado: number;
  progreso_actual: number;
}

function localDate(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function Composer({
  kind,
  onClose,
  onCreated,
  requestApi,
  reportError,
}: {
  kind: ComposerKind;
  onClose: () => void;
  onCreated: () => Promise<void>;
  requestApi: <T>(path: string, options?: ApiRequestOptions) => Promise<T>;
  reportError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [sport, setSport] = useState<SportId>("correr");
  const [category, setCategory] = useState<"club" | "race">("club");
  const [goalType, setGoalType] = useState<ApiChallenge["tipo_objetivo"]>("distancia_km");
  const [goal, setGoal] = useState("");
  const [start, setStart] = useState(() => localDate(1));
  const [end, setEnd] = useState(() => localDate(8));
  const [location, setLocation] = useState("");
  const [distance, setDistance] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (kind === "club") {
        await requestApi("/api/clubes", {
          method: "POST",
          body: { nombre: name, descripcion: description, ciudad: city, tipo_deporte: sport },
        });
      } else if (kind === "reto") {
        await requestApi("/api/retos", {
          method: "POST",
          body: {
            nombre: name,
            descripcion: description,
            tipo_objetivo: goalType,
            meta_valor: Number(goal),
            tipo_deporte: sport,
            fecha_inicio: new Date(start).toISOString(),
            fecha_fin: new Date(end).toISOString(),
          },
        });
      } else {
        await requestApi("/api/eventos/", {
          method: "POST",
          body: {
            titulo: name,
            descripcion: description,
            categoria: category,
            tipo_deporte: sport,
            fecha_inicio: new Date(start).toISOString(),
            ubicacion: location,
            ciudad: city,
            distancia_metros: distance ? Number(distance) * 1000 : null,
          },
        });
      }
      await onCreated();
      onClose();
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo crear el contenido: ${error.message}` : "No se pudo crear el contenido.");
    } finally {
      setBusy(false);
    }
  };

  const title = kind === "club" ? "Crear club" : kind === "reto" ? "Crear reto" : "Crear evento";
  let fields: ReactNode;
  if (kind === "club") {
    fields = <>
      <label>Ciudad<input required maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} /></label>
      <label>Deporte<select value={sport} onChange={(event) => setSport(event.target.value as SportId)}>{SPORTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    </>;
  } else if (kind === "reto") {
    fields = <>
      <label>Objetivo<select value={goalType} onChange={(event) => setGoalType(event.target.value as ApiChallenge["tipo_objetivo"])}><option value="distancia_km">Distancia (km)</option><option value="desnivel_metros">Desnivel (m)</option><option value="numero_actividades">Cantidad de actividades</option></select></label>
      <label>Meta<input required type="number" min="1" step="0.1" value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
      <label>Deporte<select value={sport} onChange={(event) => setSport(event.target.value as SportId)}><option value="">Todos</option>{SPORTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <div className="form-grid"><label>Desde<input required type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} /></label><label>Hasta<input required type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} /></label></div>
    </>;
  } else {
    fields = <>
      <label>Tipo<select value={category} onChange={(event) => setCategory(event.target.value as "club" | "race")}><option value="club">Encuentro</option><option value="race">Competencia</option></select></label>
      <label>Deporte<select value={sport} onChange={(event) => setSport(event.target.value as SportId)}>{SPORTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <div className="form-grid"><label>Fecha y hora<input required type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} /></label><label>Distancia (km)<input type="number" min="0" step="0.1" value={distance} onChange={(event) => setDistance(event.target.value)} /></label></div>
      <label>Ubicación<input required maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} /></label>
      <label>Ciudad<input maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} /></label>
    </>;
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="community-composer-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-handle" />
        <h2 id="community-composer-title">{title}</h2>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>Nombre<input required minLength={3} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Descripción<textarea maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          {fields}
          <button type="submit" className="button-primary" disabled={busy}>{busy ? "Publicando…" : "Publicar"}</button>
          <button type="button" className="button-outline" onClick={onClose}>Cancelar</button>
        </form>
      </section>
    </div>
  );
}

export function GroupsPage({ onOpenAthlete }: { onOpenAthlete: (athleteId: number) => void }) {
  const { ranking, requestApi, reportError } = useAppState();
  const [tab, setTab] = useState<GroupTab>("Retos");
  const [sport, setSport] = useState<SportId | "todos">("todos");
  const [page, setPage] = useState(1);
  const [clubs, setClubs] = useState<ApiClub[]>([]);
  const [challenges, setChallenges] = useState<ApiChallenge[]>([]);
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [clubIds, setClubIds] = useState<number[]>([]);
  const [challengeIds, setChallengeIds] = useState<number[]>([]);
  const [eventIds, setEventIds] = useState<number[]>([]);
  const [clubQuery, setClubQuery] = useState("");
  const [composer, setComposer] = useState<ComposerKind | null>(null);
  const [expandedClubId, setExpandedClubId] = useState<number | null>(null);
  const [clubMembers, setClubMembers] = useState<Record<number, ClubMember[]>>({});

  const loadContent = useCallback(async (isActive: () => boolean = () => true) => {
    const [clubRows, joinedClubs, challengeRows, challengeProgress, eventRows, joinedEvents] = await Promise.all([
      requestApi<ApiClub[]>("/api/clubes"),
      requestApi<number[]>("/api/clubes/mis-membresias"),
      requestApi<ApiChallenge[]>("/api/retos"),
      requestApi<ChallengeProgress[]>("/api/retos/mis-inscripciones"),
      requestApi<ApiEvent[]>("/api/eventos/"),
      requestApi<number[]>("/api/eventos/mis-inscripciones"),
    ]);
    if (!isActive()) return;
    setClubs(clubRows);
    setClubIds(joinedClubs);
    setChallenges(challengeRows);
    setChallengeIds(challengeProgress.map((item) => item.reto_id));
    if (!isActive()) return;
    setEvents(eventRows);
    setEventIds(joinedEvents);
  }, [requestApi]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadContent(() => active).catch((error: unknown) => {
        if (active) reportError(error instanceof Error ? `No se pudo cargar la comunidad: ${error.message}` : "No se pudo cargar la comunidad.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadContent, reportError]);

  const filteredClubs = useMemo(() => clubs.filter((club) =>
    (sport === "todos" || club.tipo_deporte === sport)
      && `${club.nombre} ${club.ciudad || ""} ${club.descripcion || ""}`.toLocaleLowerCase().includes(clubQuery.toLocaleLowerCase()),
  ), [clubQuery, clubs, sport]);
  const filteredChallenges = useMemo(() => challenges.filter((challenge) =>
    sport === "todos" || !challenge.tipo_deporte || challenge.tipo_deporte === sport,
  ), [challenges, sport]);
  const filteredEvents = useMemo(() => events.filter((event) =>
    (sport === "todos" || event.tipo_deporte === sport)
      && (tab !== "Eventos" || event.categoria === "club" || event.categoria === "race"),
  ), [events, sport, tab]);
  const items = tab === "Clubes" ? filteredClubs : tab === "Retos" ? filteredChallenges : filteredEvents;
  const pageCount = Math.ceil(items.length / PAGE_SIZE);
  const visibleItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleClub = async (clubId: number) => {
    try {
      await requestApi(`/api/clubes/${clubId}/membresia`, { method: "POST" });
      await loadContent();
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar la membresía.");
    }
  };
  const toggleChallenge = async (challengeId: number) => {
    try {
      if (challengeIds.includes(challengeId)) {
        await requestApi(`/api/retos/${challengeId}/inscripcion`, { method: "DELETE" });
      } else {
        await requestApi(`/api/retos/${challengeId}/inscripcion`, { method: "POST" });
      }
      await loadContent();
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar la inscripción al reto.");
    }
  };
  const toggleEvent = async (eventId: number) => {
    try {
      await requestApi(`/api/eventos/${eventId}/inscripcion`, { method: "POST" });
      await loadContent();
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar la inscripción al evento.");
    }
  };

  const toggleMembers = async (clubId: number) => {
    if (expandedClubId === clubId) {
      setExpandedClubId(null);
      return;
    }
    setExpandedClubId(clubId);
    if (clubMembers[clubId]) return;
    try {
      const members = await requestApi<ClubMember[]>(`/api/clubes/${clubId}/miembros`);
      setClubMembers((current) => ({ ...current, [clubId]: members }));
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudieron cargar los miembros del club.");
    }
  };

  const createAction = tab === "Clubes" ? "Crear club" : tab === "Retos" ? "Crear reto" : "Crear evento";
  const createKind: ComposerKind = tab === "Clubes" ? "club" : tab === "Retos" ? "reto" : "evento";

  return (
    <div className="page-stack">
      <PageTitle title="Grupos" subtitle="Contenido publicado y sincronizado por la comunidad." action={<button type="button" className="button-primary compact" onClick={() => setComposer(createKind)}><Plus size={15} /> {createAction}</button>} />
      <div className="segmented-control">
        {(["Retos", "Clubes", "Eventos"] as GroupTab[]).map((item) => (
          <button type="button" className={tab === item ? "selected" : ""} key={item} onClick={() => { setTab(item); setPage(1); }}>
            {item}
          </button>
        ))}
      </div>

      <div className="chip-row">
        {[{ id: "todos" as const, label: "Todos" }, ...SPORTS.map(({ id, label }) => ({ id, label }))].map((item) => (
          <button type="button" className={`filter-chip ${sport === item.id ? "selected" : ""}`} key={item.id} onClick={() => { setSport(item.id); setPage(1); }}>{item.label}</button>
        ))}
      </div>

      {tab === "Clubes" && <label className="search-field"><span className="sr-only">Buscar clubes</span><input value={clubQuery} placeholder="Buscar por nombre o ciudad..." onChange={(event) => { setClubQuery(event.target.value); setPage(1); }} /></label>}

      {tab === "Retos" && (
        <section>
          <SectionTitle>Retos publicados</SectionTitle>
          <div className="page-stack compact-stack">
            {visibleItems.map((item) => {
              const challenge = item as ApiChallenge;
              const joined = challengeIds.includes(challenge.id);
              const unit = challenge.tipo_objetivo === "distancia_km" ? "km" : challenge.tipo_objetivo === "desnivel_metros" ? "m de desnivel" : "actividades";
              return (
                <article className="dark-card challenge-row" key={challenge.id}>
                  <span className="challenge-tag">{challenge.meta_valor} {unit}</span>
                  <div><h3>{challenge.nombre}</h3><p>{challenge.descripcion || "Reto creado por un atleta de la comunidad."}</p><small>{challenge.tipo_deporte || "Todos los deportes"} · {formatDate(challenge.fecha_inicio)} – {formatDate(challenge.fecha_fin)} · {challenge.total_inscritos} participantes</small></div>
                  <button type="button" className={joined ? "button-outline compact" : "button-primary compact"} onClick={() => void toggleChallenge(challenge.id)}>{joined ? "Salir" : "Unirme"}</button>
                </article>
              );
            })}
          </div>
          {visibleItems.length === 0 && <EmptyState title="Todavía no hay retos reales" text="Crea uno para que otros atletas puedan sumarse." action="Crear reto" onAction={() => setComposer("reto")} />}
        </section>
      )}

      {tab === "Clubes" && (
        <section>
          <div className="page-stack compact-stack">
            {visibleItems.map((item) => {
              const club = item as ApiClub;
              const joined = clubIds.includes(club.id);
              return (
                <article className="dark-card club-card-wrap" key={club.id}>
                  <div className="club-card">
                    <div className="club-avatar"><Users size={20} /></div>
                    <div className="club-copy"><h3>{club.nombre}</h3><p><MapPin size={13} /> {club.ciudad || "Ubicación no indicada"} · {club.total_miembros} miembros</p><p>{club.descripcion || "Club creado por un atleta."}</p></div>
                    <button type="button" className={joined ? "button-outline compact" : "button-primary compact"} onClick={() => void toggleClub(club.id)}>{joined ? "Abandonar" : "Unirme"}</button>
                  </div>
                  <button type="button" className="text-action club-members-toggle" onClick={() => void toggleMembers(club.id)}>{expandedClubId === club.id ? "Ocultar miembros" : "Ver miembros"}</button>
                  {expandedClubId === club.id && <div className="club-members-list">
                    {(clubMembers[club.id] || []).map((member) => (
                      <button type="button" className="club-member" key={member.usuario_id} onClick={() => onOpenAthlete(member.usuario_id)}>
                        <span className="avatar">{member.foto_url ? <img src={member.foto_url} alt="" /> : member.nombre.slice(0, 1)}</span>
                        <span>{member.nombre} {member.apellido}</span>
                      </button>
                    ))}
                  </div>}
                </article>
              );
            })}
          </div>
          {visibleItems.length === 0 && <EmptyState title="Todavía no hay clubes reales" text="Crea un club o prueba otra búsqueda." action="Crear club" onAction={() => setComposer("club")} />}
        </section>
      )}

      {tab === "Eventos" && (
        <section>
          <div className="page-stack compact-stack">
            {visibleItems.map((item) => {
              const event = item as ApiEvent;
              const joined = eventIds.includes(event.id);
              return (
                <article className="dark-card event-row" key={event.id}>
                  <div className="event-date"><span>{new Date(event.fecha_inicio).toLocaleDateString("es-AR", { month: "short" }).toUpperCase()}</span><strong>{new Date(event.fecha_inicio).getDate()}</strong></div>
                  <div><h3>{event.titulo}</h3><p><MapPin size={13} /> {event.ubicacion} · {event.ciudad || event.tipo_deporte}</p><small><Users size={13} /> {event.total_participantes} participantes · {formatDate(event.fecha_inicio)}{event.distancia_metros ? ` · ${(event.distancia_metros / 1000).toFixed(1)} km` : ""}</small></div>
                  <button type="button" className={joined ? "button-outline compact button-success" : "button-primary compact"} onClick={() => void toggleEvent(event.id)}>{joined ? "Cancelar" : "Inscribirme"}</button>
                </article>
              );
            })}
          </div>
          {visibleItems.length === 0 && <EmptyState title="Todavía no hay eventos reales" text="Publica un encuentro o una competencia para la comunidad." action="Crear evento" onAction={() => setComposer("evento")} />}
        </section>
      )}

      {tab === "Retos" && ranking.length > 0 && (
        <section>
          <SectionTitle>Ranking semanal</SectionTitle>
          <div className="dark-card ranking-list">
            {ranking.slice(0, 5).map((athlete, index) => <div className="ranking-row" key={athlete.id}><span>{index + 1}</span><button type="button" className="ranking-profile" onClick={() => onOpenAthlete(athlete.id)}>{athlete.name}</button><small>{athlete.km.toFixed(1)} km · {athlete.coins} SC</small></div>)}
          </div>
        </section>
      )}
      {items.length > 0 && <PaginationControls page={page} pageCount={pageCount} onChange={setPage} />}
      {composer && <Composer kind={composer} onClose={() => setComposer(null)} onCreated={loadContent} requestApi={requestApi} reportError={reportError} />}
    </div>
  );
}

export function EventsPage({ onBack }: { onBack: () => void }) {
  const { requestApi, reportError } = useAppState();
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [registered, setRegistered] = useState<number[]>([]);
  const [category, setCategory] = useState<"Todos" | "club" | "race">("Todos");
  const [page, setPage] = useState(1);
  const [composerOpen, setComposerOpen] = useState(false);
  const loadEvents = useCallback(async (isActive: () => boolean = () => true) => {
    const [eventRows, registrationIds] = await Promise.all([
      requestApi<ApiEvent[]>("/api/eventos/"),
      requestApi<number[]>("/api/eventos/mis-inscripciones"),
    ]);
    if (!isActive()) return;
    setEvents(eventRows);
    setRegistered(registrationIds);
  }, [requestApi]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadEvents(() => active).catch((error: unknown) => {
        if (active) reportError(error instanceof Error ? error.message : "No se pudieron cargar los eventos.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadEvents, reportError]);

  const visibleEvents = events.filter((event) => category === "Todos" || event.categoria === category);
  const visible = visibleEvents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const toggleRegistration = async (eventId: number) => {
    try {
      await requestApi(`/api/eventos/${eventId}/inscripcion`, { method: "POST" });
      await loadEvents();
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar la inscripción.");
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title="Eventos" subtitle="Encuentros y pruebas publicados por la comunidad." onBack={onBack} action={<button type="button" className="button-primary compact" onClick={() => setComposerOpen(true)}><Plus size={15} /> Crear evento</button>} />
      <div className="chip-row">
        {(["Todos", "club", "race"] as const).map((item) => <button key={item} className={`filter-chip ${category === item ? "selected" : ""}`} type="button" onClick={() => { setCategory(item); setPage(1); }}>{item === "Todos" ? item : item === "club" ? "Encuentros" : "Competencias"}</button>)}
      </div>
      <div className="page-stack compact-stack">
        {visible.map((event) => (
          <article className="dark-card event-row" key={event.id}>
            <div className="event-date"><span>{new Date(event.fecha_inicio).toLocaleDateString("es-AR", { month: "short" }).toUpperCase()}</span><strong>{new Date(event.fecha_inicio).getDate()}</strong></div>
            <div><h3>{event.titulo}</h3><p><MapPin size={13} /> {event.ubicacion} · {event.ciudad || event.tipo_deporte}</p><small><Users size={13} /> {event.total_participantes} participantes · {formatDate(event.fecha_inicio)}</small></div>
            <button type="button" className={`button-outline compact ${registered.includes(event.id) ? "button-success" : ""}`} onClick={() => void toggleRegistration(event.id)}>{registered.includes(event.id) ? "Cancelar" : "Inscribirme"}</button>
          </article>
        ))}
      </div>
      {visible.length === 0 && <EmptyState title="No hay eventos publicados" text="Crea un encuentro para que otros atletas puedan participar." action="Crear evento" onAction={() => setComposerOpen(true)} />}
      {visibleEvents.length > 0 && <PaginationControls page={page} pageCount={Math.ceil(visibleEvents.length / PAGE_SIZE)} onChange={setPage} />}
      {composerOpen && <Composer kind="evento" onClose={() => setComposerOpen(false)} onCreated={loadEvents} requestApi={requestApi} reportError={reportError} />}
    </div>
  );
}
