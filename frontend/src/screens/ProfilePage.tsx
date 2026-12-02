"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Activity as ActivityIcon,
  Award,
  CalendarDays,
  Coins,
  Dumbbell,
  Heart,
  MapPin,
  Pencil,
  Share2,
  Shield,
  Trophy,
} from "lucide-react";
import { EmptyState, PageTitle, SectionTitle } from "../components/Ui";
import { PaginationControls } from "../components/PaginationControls";
import { ActivityRoutePreview } from "../components/ActivityRoutePreview";
import { PhotoPicker } from "../components/PhotoPicker";
import { useAppState } from "../context/AppStateContext";
import type { Activity, ScreenId } from "../types/app";

type ProfileTab = "Progreso" | "Actividades" | "Más";
type ProfileSport = "todos" | "correr" | "ciclismo" | "natacion";
const PAGE_SIZE = 5;

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getMonday(date: Date): Date {
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function weekStartKey(value: string): string {
  return dateKey(getMonday(new Date(value)));
}

function StreakCalendar({ activities, navigate }: { activities: Activity[]; navigate: (screen: ScreenId) => void }) {
  const weeks = new Set(activities.map((activity) => weekStartKey(activity.fecha)));
  let streak = 0;
  const weekStart = getMonday(new Date());
  const cursor = new Date(weekStart);
  if (!weeks.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 7);
  while (weeks.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  const nextWeek = new Date(weekStart);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const activeDays = new Set(activities
    .map((activity) => new Date(activity.fecha))
    .filter((date) => date >= weekStart && date < nextWeek)
    .map(dateKey));
  return (
    <button type="button" className="dark-card streak-profile-card" onClick={() => navigate("calendario")}>
      <div className="streak-profile-heading"><span><CalendarDays size={18} /> Serie</span><strong>Este mes ›</strong></div>
      <div className="streak-count">{streak} <small>{streak === 1 ? "semana" : "semanas"}</small></div>
      <div className="week-dots" aria-label="Actividad esta semana">{["L", "M", "X", "J", "V", "S", "D"].map((day, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return <span key={day} className={activeDays.has(dateKey(date)) ? "done" : ""}>{day}</span>; })}</div>
      <p>{streak ? "Sigue sumando días activos." : "Completa una actividad para iniciar tu serie."}</p>
    </button>
  );
}

export function ProfilePage({ navigate }: { navigate: (screen: ScreenId) => void }) {
  const { profile, ownActivities, followedIds, followerIds, wallet, saveProfile, saveProfilePhoto, signOut, reportError } = useAppState();
  const [tab, setTab] = useState<ProfileTab>("Progreso");
  const [editOpen, setEditOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const [sportFilter, setSportFilter] = useState<ProfileSport>("todos");
  const [profileMessage, setProfileMessage] = useState("");
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: profile?.nombre || "",
    apellido: profile?.apellido || "",
    ciudad: profile?.ciudad || "",
    biografia: profile?.biografia || "",
  });
  const progressActivities = useMemo(() => sportFilter === "todos" ? ownActivities : ownActivities.filter((activity) =>
    sportFilter === "correr"
      ? ["correr", "caminata", "senderismo", "carrera-montana"].includes(activity.deporte)
      : sportFilter === "ciclismo"
        ? ["ciclismo", "mtb", "gravel"].includes(activity.deporte)
        : activity.deporte === "natacion",
  ), [ownActivities, sportFilter]);
  const thisWeekKm = progressActivities
    .filter((activity) => getMonday(new Date(activity.fecha)).getTime() === getMonday(new Date()).getTime())
    .reduce((sum, activity) => sum + activity.distanciaKm, 0);
  const thisYearKm = progressActivities
    .filter((activity) => new Date(activity.fecha).getFullYear() === new Date().getFullYear())
    .reduce((sum, activity) => sum + activity.distanciaKm, 0);
  const weeklyTotals = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const start = getMonday(new Date());
    start.setDate(start.getDate() - (11 - index) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return progressActivities.filter((activity) => {
      const date = new Date(activity.fecha);
      return date >= start && date < end;
    }).reduce((sum, activity) => sum + activity.distanciaKm, 0);
  }), [progressActivities]);
  const filteredActivities = ownActivities.filter((activity) =>
    `${activity.titulo} ${activity.deporte} ${activity.descripcion}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const visibleActivities = filteredActivities.slice((activityPage - 1) * PAGE_SIZE, activityPage * PAGE_SIZE);
  const maxWeek = Math.max(...weeklyTotals, 1);

  useEffect(() => () => {
    if (profilePhotoPreview) URL.revokeObjectURL(profilePhotoPreview);
  }, [profilePhotoPreview]);

  const selectProfilePhoto = (photo: File) => {
    setProfilePhoto(photo);
    setProfilePhotoPreview(URL.createObjectURL(photo));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveProfile(form);
      if (profilePhoto) await saveProfilePhoto(profilePhoto);
      setProfilePhoto(null);
      setProfilePhotoPreview(null);
      setEditOpen(false);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo actualizar el perfil.");
    }
  };

  const shareProfile = async () => {
    try {
      await navigator.clipboard.writeText(`@atleta-${profile?.id}`);
      setProfileMessage("Identificador de atleta copiado.");
    } catch {
      setProfileMessage("No se pudo copiar el identificador.");
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title={profile ? `${profile.nombre} ${profile.apellido}` : "Tú"} subtitle="Tu perfil deportivo." action={
        <button type="button" className="icon-button" aria-label="Editar perfil" onClick={() => setEditOpen(true)}><Pencil size={17} /></button>
      } />
      <section className="profile-hero dark-card">
        <div className="profile-avatar">{profile?.foto
          ? <img src={profile.foto} alt={`Foto de ${profile.nombre}`} />
          : profile?.nombre.slice(0, 1).toUpperCase() || "A"}</div>
        <div className="profile-name"><h2>{profile?.nombre} {profile?.apellido}</h2><p>@atleta-{profile?.id} · {profile?.ciudad || "Agrega tu ciudad"}</p></div>
        <p className="profile-bio">{profile?.biografia || "Cuenta tu historia deportiva."}</p>
        <p className="profile-social-count"><button type="button" onClick={() => navigate("seguidores")}>{followerIds.length} seguidores</button><span>·</span><button type="button" onClick={() => navigate("siguiendo")}>{followedIds.length} siguiendo</button></p>
        <div className="profile-buttons"><button type="button" className="button-outline" onClick={() => { setForm({ nombre: profile?.nombre || "", apellido: profile?.apellido || "", ciudad: profile?.ciudad || "", biografia: profile?.biografia || "" }); setEditOpen(true); }}>Editar perfil</button><button type="button" className="button-outline" onClick={() => void shareProfile()}><Share2 size={15} /> Compartir perfil</button></div>
        {profileMessage && <p className="success-message" role="status">{profileMessage}</p>}
      </section>

      <div className="segmented-control">
        {(["Progreso", "Actividades", "Más"] as ProfileTab[]).map((item) => <button type="button" className={tab === item ? "selected" : ""} key={item} onClick={() => setTab(item)}>{item}</button>)}
      </div>

      {tab === "Progreso" && (
        <div className="page-stack">
          <div className="chip-row">{([{ id: "todos", label: "Todos los deportes" }, { id: "correr", label: "Carrera" }, { id: "ciclismo", label: "Ciclismo" }, { id: "natacion", label: "Natación" }] as const).map((item) => <button type="button" className={`filter-chip ${sportFilter === item.id ? "selected" : ""}`} key={item.id} onClick={() => setSportFilter(item.id)}>{item.label}</button>)}</div>
          <section className="dark-card">
            <SectionTitle>Resumen semanal</SectionTitle>
            <div className="profile-metric-grid"><div><strong>{thisWeekKm.toFixed(1)} km</strong><span>Distancia</span></div><div><strong>{progressActivities.length}</strong><span>Actividades</span></div><div><strong>{wallet.saldo_disponible}</strong><span>KinoCoins</span></div></div>
          </section>
          <section className="dark-card">
            <div className="section-title-row"><div><h2>Últimas 12 semanas</h2><p className="subtle-copy">Distancia semanal</p></div><span className="data-value">{thisYearKm.toFixed(1)} km</span></div>
            <div className="bar-chart" aria-label="Gráfico de distancia de las últimas 12 semanas">{weeklyTotals.map((value, index) => <div className="bar-chart-column" key={index}><span style={{ height: `${Math.max(value ? (value / maxWeek) * 100 : 3, 3)}%` }} /><small>{index % 2 === 0 ? `${index + 1}` : ""}</small></div>)}</div>
          </section>
          <StreakCalendar activities={progressActivities} navigate={navigate} />
          <div className="dashboard-pair"><button type="button" className="dark-card dashboard-tile" onClick={() => navigate("estadisticas")}><ActivityIcon /><strong>Predicciones de rendimiento</strong><span>Último mes ›</span></button><button type="button" className="dark-card dashboard-tile" onClick={() => navigate("estadisticas")}><Award /><strong>Mejores tiempos</strong><span>PR · 2 · 3 ›</span></button></div>
          <div className="dashboard-pair"><button type="button" className="dark-card dashboard-tile" onClick={() => navigate("estadisticas")}><Heart /><strong>Metas</strong><span>Define tu próxima meta ›</span></button><button type="button" className="dark-card dashboard-tile" onClick={() => navigate("estadisticas")}><ActivityIcon /><strong>Esfuerzo relativo</strong><span>Esta semana ›</span></button></div>
        </div>
      )}

      {tab === "Actividades" && (
        <div className="page-stack">
          <label className="search-field"><input value={search} onChange={(event) => { setSearch(event.target.value); setActivityPage(1); }} placeholder="Buscar por palabra clave" /></label>
          <section className="trial-card"><span className="premium-lock">🔒</span><h3>Funciones Premium</h3><p>Explora herramientas avanzadas para tus rutas y tu progreso.</p><button className="button-primary" type="button" onClick={() => navigate("premium")}>Ver beneficios Premium</button></section>
          <SectionTitle>Mis actividades ({filteredActivities.length})</SectionTitle>
          {filteredActivities.length === 0 ? <EmptyState title="Aún no tienes actividades" text="Tus actividades aparecerán aquí cuando registres la primera." /> : visibleActivities.map((activity) => (
            <article className="dark-card own-activity-row" key={activity.id}>
              <strong>{activity.titulo}</strong>
              <span>{activity.deporte} · {new Date(activity.fecha).toLocaleDateString("es-AR")} {new Date(activity.fecha).setHours(0, 0, 0, 0) > new Date().setHours(0, 0, 0, 0) && <span className="planned-badge">Planificado</span>}</span>
              <b>{activity.distanciaKm.toFixed(2)} km</b>
              <ActivityRoutePreview activity={activity} />
            </article>
          ))}
          <PaginationControls page={activityPage} pageCount={Math.ceil(filteredActivities.length / PAGE_SIZE)} onChange={setActivityPage} />
        </div>
      )}

      {tab === "Más" && (
        <div className="page-stack">
          <section className="dark-card quick-links">
            <button type="button" onClick={() => navigate("estadisticas")}><span><ActivityIcon /> Estadísticas <small>{thisYearKm.toFixed(1)} km este año</small></span><b>›</b></button>
            <button type="button" onClick={() => navigate("segmentos")}><span><MapPin /> Segmentos <small>—</small></span><b>›</b></button>
            <button type="button" onClick={() => navigate("equipamiento")}><span><Dumbbell /> Equipamiento <small>—</small></span><b>›</b></button>
            <button type="button" onClick={() => navigate("recompensas")}><span><Coins /> Monedas y recompensas <small>{wallet.saldo_disponible} KinoCoins</small></span><b>›</b></button>
          </section>
          <section className="coin-rule-card"><Coins size={24} /><div><h3>Gana KinoCoins</h3><p>1 moneda cada 5 km válidos, sin límite diario. Se consideran actividades multideporte verificadas.</p><button type="button" onClick={() => navigate("recompensas")}>Ver reglas y comercios →</button></div></section>
          <section className="dark-card challenge-row"><Trophy /><div><h3>Retos</h3><p>Únete a los retos de la comunidad.</p><button type="button" className="text-action" onClick={() => navigate("grupos")}>Encuentra nuevos retos →</button></div></section>
          <section className="dark-card">
            <div className="section-title-row"><h2>Vitrina de trofeos</h2><button type="button" className="text-action" onClick={() => navigate("trofeos")}>Todos los trofeos ›</button></div>
            <div className="trophy-shelf"><span className="trophy-badge locked"><Trophy /></span><span className="trophy-badge locked"><Award /></span><span className="trophy-badge locked"><Shield /></span></div>
            <p className="subtle-copy">{ownActivities.length ? "Sigue entrenando para desbloquear insignias." : "0 trofeos · Registra una actividad para empezar."}</p>
          </section>
          <button type="button" className="button-outline" onClick={signOut}>Cerrar sesión</button>
        </div>
      )}

      {editOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setEditOpen(false)}>
          <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-handle" /><h2 id="edit-profile-title">Editar perfil</h2>
            <form className="auth-form" onSubmit={(event) => void save(event)}>
              <PhotoPicker label={profilePhoto ? profilePhoto.name : "Cambiar foto de perfil"} onSelect={selectProfilePhoto} onError={reportError} />
              {profilePhotoPreview && <img className="profile-photo-preview" src={profilePhotoPreview} alt="Vista previa de la nueva foto de perfil" />}
              <label>Nombre<input required minLength={2} value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} /></label>
              <label>Apellido<input required minLength={2} value={form.apellido} onChange={(event) => setForm({ ...form, apellido: event.target.value })} /></label>
              <label>Ciudad<input value={form.ciudad} onChange={(event) => setForm({ ...form, ciudad: event.target.value })} /></label>
              <label>Biografía<textarea rows={3} value={form.biografia} onChange={(event) => setForm({ ...form, biografia: event.target.value })} /></label>
              <button type="submit" className="button-primary">Guardar cambios</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
