"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, MapPin, Plus, Search, UserPlus, Users, X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Contacts } from "@capacitor-community/contacts";
import { QRCodeSVG } from "qrcode.react";
import { PaginationControls } from "../components/PaginationControls";
import { EmptyState, PageTitle } from "../components/Ui";
import { SPORTS } from "../data/fixtures";
import { useAppState } from "../context/AppStateContext";
import { getApiBaseUrl } from "../lib/api";
import type { ScreenId, SportId } from "../types/app";

type SearchSection = "Personas" | "Clubes";
type FriendSection = "Sugeridos" | "Contactos" | "Código QR" | "Amigos";
type ContactStatus = "idle" | "loading" | "ready" | "denied" | "unsupported";
const PAGE_SIZE = 4;

interface ApiAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad: string | null;
  biografia: string | null;
  foto_url: string | null;
}

interface ApiClub {
  id: number;
  nombre: string;
  descripcion: string | null;
  ciudad: string | null;
  tipo_deporte: SportId;
  total_miembros: number;
}

interface ClubMember {
  usuario_id: number;
  nombre: string;
  apellido: string;
  foto_url: string | null;
}

interface BrowserContactPicker extends Navigator {
  contacts?: {
    select: (properties: ("email" | "name")[], options?: { multiple?: boolean }) => Promise<{ email?: string[] }[]>;
  };
}

function isPermissionGranted(value: string): boolean {
  return value === "granted" || value === "limited";
}

export function SearchPage({
  onBack,
  navigate,
  onOpenAthlete,
}: {
  onBack: () => void;
  navigate: (screen: ScreenId) => void;
  onOpenAthlete: (athleteId: number) => void;
}) {
  const { profile, athletes, followedIds, toggleFollow, reportError, requestApi } = useAppState();
  const [section, setSection] = useState<SearchSection>("Personas");
  const [friendSection, setFriendSection] = useState<FriendSection>("Sugeridos");
  const [query, setQuery] = useState("");
  const [clubSport, setClubSport] = useState<SportId | "todos">("todos");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [clubs, setClubs] = useState<ApiClub[]>([]);
  const [joinedClubIds, setJoinedClubIds] = useState<number[]>([]);
  const [contactStatus, setContactStatus] = useState<ContactStatus>("idle");
  const [contactMessage, setContactMessage] = useState("");
  const [contactMatches, setContactMatches] = useState<ApiAthlete[]>([]);
  const [manualEmail, setManualEmail] = useState("");
  const [clubMembers, setClubMembers] = useState<Record<number, ClubMember[]>>({});
  const [expandedClubId, setExpandedClubId] = useState<number | null>(null);
  const [clubComposerOpen, setClubComposerOpen] = useState(false);
  const [clubName, setClubName] = useState("");
  const [clubDescription, setClubDescription] = useState("");
  const [clubCity, setClubCity] = useState("");
  const [clubSportDraft, setClubSportDraft] = useState<SportId>("correr");
  const [clubBusy, setClubBusy] = useState(false);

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
  const friends = useMemo(() => athletes.filter((athlete) =>
    followedIds.includes(athlete.id)
      && `${athlete.nombre} ${athlete.apellido} ${athlete.ciudad} ${athlete.id} @atleta-${athlete.id}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  ), [athletes, followedIds, query]);
  const matchedContacts = useMemo(() => contactMatches.filter((athlete) =>
    `${athlete.nombre} ${athlete.apellido} ${athlete.ciudad || ""}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  ), [contactMatches, query]);
  const clubResults = clubs.filter((club) =>
    (clubSport === "todos" || club.tipo_deporte === clubSport)
      && `${club.nombre} ${club.ciudad || ""} ${club.descripcion || ""}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const currentItems = section === "Clubes"
    ? clubResults
    : friendSection === "Contactos"
      ? matchedContacts
      : friendSection === "Amigos"
        ? friends
        : friendSection === "Sugeridos"
          ? suggestions
          : [];
  const pageCount = Math.ceil(currentItems.length / PAGE_SIZE);
  const visibleItems = currentItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const matchContactEmails = useCallback(async (emails: string[]) => {
    const uniqueEmails = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))].slice(0, 500);
    if (uniqueEmails.length === 0) {
      setContactMatches([]);
      setContactMessage("Ninguno de tus contactos está en la aplicación");
      setContactStatus("ready");
      return;
    }
    setContactStatus("loading");
    try {
      const matches = await requestApi<ApiAthlete[]>("/api/usuarios/contactos/coincidencias", {
        method: "POST",
        body: { correos: uniqueEmails },
      });
      setContactMatches(matches);
      setContactMessage(matches.length ? "" : "Ninguno de tus contactos está en la aplicación");
      setContactStatus("ready");
    } catch (error) {
      setContactStatus("denied");
      setContactMessage(error instanceof Error ? `No se pudieron buscar coincidencias: ${error.message}` : "No se pudieron buscar coincidencias.");
    }
  }, [requestApi]);

  const requestContacts = useCallback(async () => {
    setContactStatus("loading");
    setContactMessage("");
    try {
      if (Capacitor.isNativePlatform()) {
        let permission = await Contacts.checkPermissions();
        if (!isPermissionGranted(permission.contacts)) permission = await Contacts.requestPermissions();
        if (!isPermissionGranted(permission.contacts)) {
          setContactStatus("denied");
          setContactMessage("Se necesita acceso a contactos para buscar amigos. Puedes reintentar o buscar manualmente por correo.");
          return;
        }
        const result = await Contacts.getContacts({ projection: { name: true, emails: true } });
        const emails = result.contacts.flatMap((contact) => (contact.emails || [])
          .map((item) => item.address || "")
          .filter(Boolean));
        await matchContactEmails(emails);
        return;
      }

      const picker = (navigator as BrowserContactPicker).contacts;
      if (!picker) {
        setContactStatus("unsupported");
        setContactMessage("Este navegador no permite leer contactos. Puedes buscar manualmente por correo.");
        return;
      }
      const result = await picker.select(["email", "name"], { multiple: true });
      await matchContactEmails(result.flatMap((contact) => contact.email || []));
    } catch (error) {
      setContactStatus("denied");
      setContactMessage(error instanceof Error ? error.message : "No se pudo acceder a los contactos.");
    }
  }, [matchContactEmails]);

  useEffect(() => {
    if (section === "Personas" && friendSection === "Contactos" && contactStatus === "idle") {
      const timer = window.setTimeout(() => { void requestContacts(); }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [contactStatus, friendSection, requestContacts, section]);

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

  const submitManualEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await matchContactEmails([manualEmail]);
  };

  const createClub = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setClubBusy(true);
    try {
      await requestApi("/api/clubes", {
        method: "POST",
        body: {
          nombre: clubName.trim(),
          descripcion: clubDescription.trim() || null,
          ciudad: clubCity.trim() || null,
          tipo_deporte: clubSportDraft,
        },
      });
      await loadClubs();
      setClubComposerOpen(false);
      setClubName("");
      setClubDescription("");
      setClubCity("");
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo crear el club: ${error.message}` : "No se pudo crear el club.");
    } finally {
      setClubBusy(false);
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
      const rows = await requestApi<ClubMember[]>(`/api/clubes/${clubId}/miembros`);
      setClubMembers((current) => ({ ...current, [clubId]: rows }));
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudieron cargar los miembros del club.");
    }
  };

  const changeSection = (nextSection: SearchSection) => {
    setSection(nextSection);
    setPage(1);
    setQuery("");
  };

  const profileButton = (athlete: { id: number; nombre: string; apellido: string; ciudad?: string | null; foto?: string | null; foto_url?: string | null }) => {
    const photo = athlete.foto || athlete.foto_url;
    return (
      <button type="button" className="person-info-button" onClick={() => onOpenAthlete(athlete.id)}>
        <div className="avatar">{photo ? <img src={photo.startsWith("http") ? photo : `${getApiBaseUrl()}${photo}`} alt="" /> : athlete.nombre.slice(0, 1)}</div>
        <span className="person-copy"><strong>{athlete.nombre} {athlete.apellido}</strong><span>{athlete.ciudad || "Comunidad Kino"}</span></span>
      </button>
    );
  };

  return (
    <div className="page-stack">
      <PageTitle title="Buscar" subtitle="Encuentra personas y clubes." onBack={onBack} action={section === "Clubes"
        ? <button type="button" className="button-primary compact" aria-label="Crear club" onClick={() => setClubComposerOpen(true)}><Plus size={16} /> Crear</button>
        : undefined} />
      <div className="segmented-control search-tabs">
        {(["Personas", "Clubes"] as SearchSection[]).map((item) => <button type="button" className={section === item ? "selected" : ""} key={item} onClick={() => changeSection(item)}>{item}</button>)}
      </div>

      <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={section === "Clubes" ? "Encuentra un club..." : "Buscar en Kino"} /></label>

      {section === "Personas" && (
        <div className="segmented-control small-tabs search-subtabs">
          {(["Sugeridos", "Contactos", "Código QR", "Amigos"] as FriendSection[]).map((item) => <button type="button" className={friendSection === item ? "selected" : ""} key={item} onClick={() => { setFriendSection(item); setPage(1); }}>{item}</button>)}
        </div>
      )}

      {section === "Clubes" && (
        <div className="chip-row">
          <label className="filter-select">Deporte<select value={clubSport} onChange={(event) => { setClubSport(event.target.value as SportId | "todos"); setPage(1); }}><option value="todos">Todos</option>{SPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        </div>
      )}

      {section === "Personas" && friendSection === "Código QR" && (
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

      {section === "Personas" && friendSection === "Contactos" && (
        <section className="contact-permission-card" aria-live="polite">
          {contactStatus === "loading" ? <p>Buscando coincidencias…</p> : contactMessage && <p>{contactMessage}</p>}
          {contactStatus === "denied" && <button type="button" className="button-outline compact" onClick={() => void requestContacts()}>Reintentar permiso</button>}
          {(contactStatus === "denied" || contactStatus === "unsupported") && (
            <form className="manual-contact-search" onSubmit={(event) => void submitManualEmail(event)}>
              <label>Buscar por correo electrónico<input type="email" required value={manualEmail} onChange={(event) => setManualEmail(event.target.value)} placeholder="persona@correo.com" /></label>
              <button type="submit" className="button-outline compact">Buscar</button>
            </form>
          )}
          {contactStatus === "ready" && matchedContacts.length === 0 && !contactMessage && <p>Ninguno de tus contactos está en la aplicación</p>}
        </section>
      )}

      {section === "Personas" && (friendSection === "Sugeridos" || friendSection === "Contactos" || friendSection === "Amigos") && (
        <section>
          <p className="eyebrow">{friendSection === "Sugeridos" ? "PERSONAS QUE QUIZÁS CONOZCAS" : friendSection === "Contactos" ? "CONTACTOS QUE USAN KINO" : "TUS AMIGOS EN KINO"}</p>
          {visibleItems.length === 0 ? (
            <EmptyState
              title={friendSection === "Contactos" && contactStatus === "ready" ? "Ninguno de tus contactos está en la aplicación" : friendSection === "Amigos" ? "Todavía no sigues a nadie" : friendSection === "Contactos" ? "Solicita acceso a tus contactos" : "No encontramos atletas"}
              text={friendSection === "Sugeridos" ? "Cuando haya más atletas disponibles aparecerán aquí." : friendSection === "Amigos" ? "Sigue personas para verlas en esta lista." : "Autoriza el acceso o busca manualmente por correo."}
              action={friendSection === "Contactos" && contactStatus === "idle" ? "Agregar contacto" : undefined}
              onAction={() => void requestContacts()}
            />
          ) : (
            <div className="page-stack compact-stack">
              {visibleItems.map((person) => {
                if (!("apellido" in person)) return null;
                const athlete = person;
                const isFriend = followedIds.includes(athlete.id);
                return (
                  <article className="dark-card person-row" key={athlete.id}>
                    {profileButton(athlete)}
                    {friendSection === "Amigos"
                      ? <button className="button-outline compact" type="button" onClick={() => navigate("mensajes")}>Mensaje</button>
                      : <button className={isFriend ? "button-outline compact" : "button-primary compact"} type="button" disabled={busyId === athlete.id} onClick={() => void follow(athlete.id)}>
                        {isFriend ? <><Check size={14} /> Siguiendo</> : <><UserPlus size={14} /> Seguir</>}
                      </button>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {section === "Clubes" && (
        <section>
          {visibleItems.length === 0 ? <EmptyState title="No hay clubes con ese filtro" text="Prueba con otra búsqueda o deporte." action="Crear club" onAction={() => setClubComposerOpen(true)} /> : (
            <div className="page-stack compact-stack">
              {visibleItems.map((item) => {
                const club = item as ApiClub;
                const joined = joinedClubIds.includes(club.id);
                return (
                  <article className="dark-card club-card-wrap" key={club.id}>
                    <div className="club-card">
                      <div className="club-avatar"><Users size={20} /></div>
                      <div className="club-copy"><h3>{club.nombre}</h3><p><MapPin size={13} /> {club.ciudad || "Ubicación no indicada"} · {club.total_miembros.toLocaleString("es-AR")} miembros</p><p>{club.descripcion || "Club creado por un atleta."}</p></div>
                      <button className={joined ? "button-outline compact" : "button-primary compact"} type="button" onClick={() => {
                        void requestApi(`/api/clubes/${club.id}/membresia`, { method: "POST" })
                          .then(() => loadClubs())
                          .catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudo actualizar la membresía."));
                      }}>{joined ? <><Check size={14} /> Salir</> : "Unirse"}</button>
                    </div>
                    <button type="button" className="text-action club-members-toggle" onClick={() => void toggleMembers(club.id)}>
                      {expandedClubId === club.id ? "Ocultar miembros" : "Ver miembros"}
                    </button>
                    {expandedClubId === club.id && <div className="club-members-list">
                      {(clubMembers[club.id] || []).map((member) => (
                        <button type="button" className="club-member" key={member.usuario_id} onClick={() => onOpenAthlete(member.usuario_id)}>
                          <span className="avatar">{member.foto_url ? <img src={member.foto_url.startsWith("http") ? member.foto_url : `${getApiBaseUrl()}${member.foto_url}`} alt="" /> : member.nombre.slice(0, 1)}</span>
                          <span>{member.nombre} {member.apellido}</span>
                        </button>
                      ))}
                    </div>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!(section === "Personas" && friendSection === "Código QR") && <PaginationControls page={page} pageCount={pageCount} onChange={setPage} />}

      {clubComposerOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setClubComposerOpen(false)}>
          <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="create-club-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-top"><div className="sheet-handle" /><button className="icon-button" type="button" aria-label="Cerrar" onClick={() => setClubComposerOpen(false)}><X size={18} /></button></div>
            <h2 id="create-club-title">Crear club</h2>
            <form className="auth-form" onSubmit={(event) => void createClub(event)}>
              <label>Nombre<input required minLength={3} maxLength={120} value={clubName} onChange={(event) => setClubName(event.target.value)} /></label>
              <label>Deporte<select value={clubSportDraft} onChange={(event) => setClubSportDraft(event.target.value as SportId)}>{SPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
              <label>Descripción<textarea rows={3} maxLength={1000} value={clubDescription} onChange={(event) => setClubDescription(event.target.value)} /></label>
              <label>Ciudad<input maxLength={80} value={clubCity} onChange={(event) => setClubCity(event.target.value)} /></label>
              <button type="submit" className="button-primary" disabled={clubBusy}>{clubBusy ? "Creando…" : "Crear club"}</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
