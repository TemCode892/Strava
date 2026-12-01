"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Medal, Plus, Trophy } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import type { Activity, PlannedRoute, SportId } from "../types/app";

interface Segment {
  id: number;
  creador_id: number;
  nombre: string;
  ciudad: string | null;
  tipo_deporte: SportId;
  distancia_metros: number;
  desnivel_positivo_metros: number;
  pendiente_promedio_porcentaje: number;
  lat_inicio: number;
  lon_inicio: number;
  lat_fin: number;
  lon_fin: number;
  trazado_gps: { lat: number; lon: number; elapsed_seconds?: number | null }[] | null;
  fecha_creacion: string;
}

interface LeaderboardEntry {
  posicion: number;
  es_kom: boolean;
  esfuerzo_id: number;
  usuario_id: number;
  nombre_atleta: string;
  actividad_id: number | null;
  tiempo_segundos: number;
  velocidad_promedio_kmh: number;
  ritmo_promedio_min_km: number | null;
  fecha_esfuerzo: string;
  validado_gps: boolean;
}

const SEGMENT_SPORTS: SportId[] = ["correr", "ciclismo", "caminata", "senderismo"];

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

function routeToSegment(route: PlannedRoute, name: string) {
  const firstPoint = route.points[0];
  const lastPoint = route.points[route.points.length - 1];
  return {
    nombre: name.trim() || route.name,
    ciudad: route.city || null,
    tipo_deporte: route.sport,
    distancia_metros: Math.round(route.distanceKm * 1000),
    desnivel_positivo_metros: route.elevationM,
    lat_inicio: firstPoint.lat,
    lon_inicio: firstPoint.lon,
    lat_fin: lastPoint.lat,
    lon_fin: lastPoint.lon,
    trazado_gps: route.points,
  };
}

export function SegmentsPage({ onBack }: { onBack: () => void }) {
  const { plannedRoutes, ownActivities, requestApi, reportError } = useAppState();
  const [sport, setSport] = useState<SportId>("correr");
  const [segments, setSegments] = useState<Segment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [leaderboardState, setLeaderboardState] = useState<{ segmentId: number; entries: LeaderboardEntry[] } | null>(null);
  const [routeId, setRouteId] = useState("");
  const [segmentName, setSegmentName] = useState("");
  const [timeSeconds, setTimeSeconds] = useState("");
  const [activityId, setActivityId] = useState("");
  const [loading, setLoading] = useState(false);
  const [savingSegment, setSavingSegment] = useState(false);
  const [savingEffort, setSavingEffort] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const routes = useMemo(
    () => plannedRoutes.filter((route) => route.sport === sport && route.points.length > 1),
    [plannedRoutes, sport],
  );
  const selectedRoute = routes.find((route) => String(route.id) === routeId);
  const gpsActivities = ownActivities.filter((activity: Activity) =>
    activity.deporte === sport
    && (activity.rutaGPS?.length || 0) >= 2
    && activity.rutaGPS?.every((point) => Number.isFinite(point.elapsed_seconds)),
  );
  const selectedSegment = segments.find((segment) => segment.id === selectedId);
  const leaderboard = selectedId === null || leaderboardState?.segmentId !== selectedId
    ? []
    : leaderboardState.entries;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ tipo_deporte: sport });
      requestApi<Segment[]>(`/api/segmentos/?${params}`)
        .then((rows) => { if (active) setSegments(rows); })
        .catch((error: unknown) => {
          if (active) reportError(error instanceof Error ? `No se pudieron cargar los segmentos: ${error.message}` : "No se pudieron cargar los segmentos.");
        })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [reportError, requestApi, sport]);

  useEffect(() => {
    if (selectedId === null) return;
    let active = true;
    const timer = window.setTimeout(() => {
      requestApi<LeaderboardEntry[]>(`/api/segmentos/${selectedId}/clasificacion`)
        .then((entries) => { if (active) setLeaderboardState({ segmentId: selectedId, entries }); })
        .catch((error: unknown) => {
          if (active) reportError(error instanceof Error ? `No se pudo cargar la clasificación: ${error.message}` : "No se pudo cargar la clasificación.");
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [reportError, requestApi, selectedId]);

  const createSegment = async () => {
    if (!selectedRoute) {
      reportError("Elige una ruta real guardada para crear el segmento.");
      return;
    }
    setSavingSegment(true);
    try {
      const created = await requestApi<Segment>("/api/segmentos/", {
        method: "POST",
        body: routeToSegment(selectedRoute, segmentName),
      });
      setSegments((current) => [created, ...current]);
      setSelectedId(created.id);
      setSegmentName("");
      setShowCreateForm(false);
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo crear el segmento: ${error.message}` : "No se pudo crear el segmento.");
    } finally {
      setSavingSegment(false);
    }
  };

  const registerEffort = async () => {
    const time = Number(timeSeconds);
    if (!selectedId || !Number.isFinite(time) || time <= 0) {
      reportError("Ingresa un tiempo en segundos mayor que cero.");
      return;
    }
    setSavingEffort(true);
    try {
      await requestApi(`/api/segmentos/${selectedId}/esfuerzos`, {
        method: "POST",
        body: { tiempo_segundos: Math.round(time) },
      });
      setTimeSeconds("");
      setLeaderboardState({
        segmentId: selectedId,
        entries: await requestApi<LeaderboardEntry[]>(`/api/segmentos/${selectedId}/clasificacion`),
      });
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo registrar el tiempo: ${error.message}` : "No se pudo registrar el tiempo.");
    } finally {
      setSavingEffort(false);
    }
  };

  const validateGpsEffort = async () => {
    if (!selectedId || !activityId) {
      reportError("Selecciona una actividad GPS registrada del mismo deporte.");
      return;
    }
    setSavingEffort(true);
    try {
      await requestApi(`/api/segmentos/${selectedId}/esfuerzos`, {
        method: "POST",
        body: { actividad_id: Number(activityId) },
      });
      setActivityId("");
      setLeaderboardState({
        segmentId: selectedId,
        entries: await requestApi<LeaderboardEntry[]>(`/api/segmentos/${selectedId}/clasificacion`),
      });
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo validar el trazado GPS: ${error.message}` : "No se pudo validar el trazado GPS.");
    } finally {
      setSavingEffort(false);
    }
  };

  return (
    <div className="page-stack">
      <PageTitle title="Segmentos" subtitle="Tramos reales y clasificaciones compartidas." onBack={onBack} />
      <div className="segment-toolbar">
        <label className="sport-select">
          <span className="sr-only">Deporte del segmento</span>
          <select value={sport} onChange={(event) => { setLoading(true); setSport(event.target.value as SportId); setSelectedId(null); }}>
            {SEGMENT_SPORTS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button type="button" className="button-primary compact" onClick={() => setShowCreateForm((open) => !open)}>
          <Plus size={14} /> Crear segmento
        </button>
      </div>

      {showCreateForm && (
        <section className="segment-create-card">
          <h2>Crear desde una ruta guardada</h2>
          <p>El segmento copiará el trazado GPS real de una ruta compartida de este deporte.</p>
          {routes.length === 0 ? (
            <EmptyState title="No hay rutas disponibles" text="Primero crea y guarda una ruta real en Mapas." />
          ) : (
            <>
              <label className="route-name-field">Ruta
                <select value={routeId} onChange={(event) => setRouteId(event.target.value)}>
                  <option value="">Selecciona una ruta</option>
                  {routes.map((route) => <option key={route.id} value={route.id}>{route.name} · {route.distanceKm.toFixed(2)} km</option>)}
                </select>
              </label>
              <label className="route-name-field">Nombre del segmento
                <input value={segmentName} onChange={(event) => setSegmentName(event.target.value)} maxLength={120} placeholder={selectedRoute?.name || "Nombre del tramo"} />
              </label>
              <button type="button" className="button-primary" disabled={savingSegment || !selectedRoute} onClick={() => void createSegment()}>
                {savingSegment ? "Creando…" : "Publicar segmento"}
              </button>
            </>
          )}
        </section>
      )}

      {loading ? <p className="muted-panel">Cargando segmentos…</p> : segments.length === 0 ? (
        <EmptyState title="Aún no hay segmentos" text="Los segmentos reales que publique la comunidad aparecerán aquí." />
      ) : (
        <div className="segment-list">
          {segments.map((segment) => (
            <article key={segment.id} className={`segment-card ${selectedId === segment.id ? "segment-card-active" : ""}`}>
              <div className="segment-card-icon"><MapPin size={18} /></div>
              <div className="segment-card-copy">
                <h2>{segment.nombre}</h2>
                <p>{segment.ciudad || "Ubicación no especificada"} · {segment.tipo_deporte}</p>
                <span>{(segment.distancia_metros / 1000).toFixed(2)} km · +{Math.round(segment.desnivel_positivo_metros)} m</span>
              </div>
              <button type="button" className="button-outline compact" onClick={() => setSelectedId(selectedId === segment.id ? null : segment.id)}>
                <Trophy size={14} /> Clasificación
              </button>
            </article>
          ))}
        </div>
      )}

      {selectedSegment && (
        <section className="segment-leaderboard">
          <div className="segment-heading">
            <div><h2>{selectedSegment.nombre}</h2><p>{selectedSegment.trazado_gps?.length || 0} puntos GPS del recorrido</p></div>
            <Medal size={20} />
          </div>
          <p className="segment-disclaimer">Puedes validar el tiempo con una actividad GPS registrada; los tiempos manuales se mantienen como declarados.</p>
          <label className="route-name-field">Validar desde una actividad GPS
            <select value={activityId} onChange={(event) => setActivityId(event.target.value)}>
              <option value="">Selecciona una actividad</option>
              {gpsActivities.map((activity) => <option key={activity.id} value={activity.id}>{activity.titulo} · {new Date(activity.fecha).toLocaleDateString("es-AR")}</option>)}
            </select>
          </label>
          <button type="button" className="button-primary" disabled={savingEffort || !activityId} onClick={() => void validateGpsEffort()}>
            {savingEffort ? "Validando…" : "Validar tiempo con GPS"}
          </button>
          <h3>O registra un tiempo declarado</h3>
          <label className="route-name-field">Tu tiempo en segundos
            <input type="number" min="1" step="1" value={timeSeconds} onChange={(event) => setTimeSeconds(event.target.value)} placeholder="Ej. 1520" />
          </label>
          <button type="button" className="button-primary" disabled={savingEffort || !timeSeconds} onClick={() => void registerEffort()}>
            {savingEffort ? "Registrando…" : "Registrar mi tiempo"}
          </button>
          {leaderboard.length === 0 ? (
            <EmptyState title="Clasificación vacía" text="Todavía no hay tiempos registrados para este segmento." />
          ) : (
            <ol className="segment-ranking">
              {leaderboard.map((entry) => (
                <li key={entry.esfuerzo_id}>
                  <span className="segment-position">{entry.posicion}{entry.es_kom ? "°" : ""}</span>
                  <strong>{entry.nombre_atleta} <small>{entry.validado_gps ? "GPS validado" : "Declarado"}</small></strong>
                  <span>{formatTime(entry.tiempo_segundos)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
