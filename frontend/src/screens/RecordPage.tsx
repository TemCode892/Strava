"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Check, Crosshair, LocateFixed, Map as MapIcon, Pause, Play, Settings, Square } from "lucide-react";
import type { BackgroundGeolocationPlugin, Location } from "@capacitor-community/background-geolocation";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { useAppState } from "../context/AppStateContext";
import { SPORTS } from "../data/fixtures";
import { requestPreciseLocationPermission } from "../lib/location";
import type { SportId } from "../types/app";

type RecordingStatus = "idle" | "recording" | "paused";
interface GpsCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}
interface GpsPoint {
  lat: number;
  lon: number;
  elapsed_seconds: number;
}

const backgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");
const DEFAULT_MAP_CENTER: [number, number] = [-34.6037, -58.3816];
const RealRouteMap = dynamic(
  () => import("../components/RealRouteMap").then((module) => module.RealRouteMap),
  { ssr: false, loading: () => <div className="map-loading">Cargando mapa…</div> },
);

function distanceBetween(a: GpsPoint, b: GpsPoint): number {
  const radians = (value: number) => value * Math.PI / 180;
  const latDelta = radians(b.lat - a.lat);
  const lonDelta = radians(b.lon - a.lon);
  const value = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining].map((part) => String(part).padStart(2, "0")).join(":");
}

export function RecordPage({ onOpenMaps }: { onOpenMaps: () => void }) {
  const { saveActivity, reportError } = useAppState();
  const [sport, setSport] = useState<SportId>("correr");
  const [status, setStatus] = useState<RecordingStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const watchId = useRef<number | null>(null);
  const nativeWatchId = useRef<string | null>(null);
  const statusRef = useRef(status);
  const pointsRef = useRef<GpsPoint[]>([]);
  const distanceRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const elapsedBeforePauseRef = useRef(0);
  const sportMeta = SPORTS.find((item) => item.id === sport)!;

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (status !== "recording") return;
    const updateElapsedTime = () => {
      const currentElapsed = startedAtRef.current === null
        ? 0
        : Date.now() - startedAtRef.current;
      setSeconds(Math.floor((elapsedBeforePauseRef.current + currentElapsed) / 1000));
    };
    updateElapsedTime();
    const timer = window.setInterval(updateElapsedTime, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => () => {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    const watcherId = nativeWatchId.current;
    if (watcherId !== null) {
      nativeWatchId.current = null;
      void backgroundGeolocation.removeWatcher({ id: watcherId }).catch((error: unknown) => {
        console.error("No se pudo detener el seguimiento GPS al cerrar la pantalla.", error);
      });
    }
  }, []);

  const onPosition = (coordinates: GpsCoordinates) => {
    setAccuracy(coordinates.accuracy);
    if (statusRef.current !== "recording") return;
    const elapsedMs = elapsedBeforePauseRef.current
      + (startedAtRef.current === null ? 0 : Date.now() - startedAtRef.current);
    const nextPoint = {
      lat: coordinates.latitude,
      lon: coordinates.longitude,
      elapsed_seconds: elapsedMs / 1000,
    };
    const previous = pointsRef.current[pointsRef.current.length - 1];
    if (previous) {
      const segment = distanceBetween(previous, nextPoint);
      if (segment < 100 && segment > 1) {
        distanceRef.current += segment;
        setDistanceMeters(distanceRef.current);
      }
    }
    pointsRef.current = [...pointsRef.current, nextPoint];
    setPoints(pointsRef.current);
  };

  const stopGpsWatch = async () => {
    if (watchId.current !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    }
    if (nativeWatchId.current !== null) {
    await backgroundGeolocation.removeWatcher({ id: nativeWatchId.current });
    nativeWatchId.current = null;
    }
  };

  const failTracking = (message: string) => {
    startedAtRef.current = null;
    statusRef.current = "idle";
    setStatus("idle");
    reportError(message);
    void stopGpsWatch().catch((error: unknown) => {
    console.error("No se pudo detener el seguimiento GPS después de un error.", error);
    });
  };

  const startGpsWatch = async () => {
    if (Capacitor.isNativePlatform()) {
    await requestPreciseLocationPermission();
    const notificationPermission = await LocalNotifications.requestPermissions();
    if (notificationPermission.display !== "granted") {
      throw new Error("Concede permiso para las notificaciones y permitir el GPS en segundo plano.");
    }
    nativeWatchId.current = await backgroundGeolocation.addWatcher({
      backgroundMessage: "El registro GPS continúa activo hasta finalizar la actividad.",
      backgroundTitle: "Kino: registro GPS",
      requestPermissions: true,
      stale: false,
      distanceFilter: 0,
    }, (location?: Location, error?: Error) => {
      if (error) {
        failTracking(`No se pudo obtener el GPS: ${error.message}`);
        return;
      }
      if (location) onPosition(location);
    });
    return;
    }

    if (!navigator.geolocation) {
    throw new Error("Este dispositivo no ofrece geolocalización. No se inició una actividad simulada.");
    }
    watchId.current = navigator.geolocation.watchPosition(
    (position) => onPosition(position.coords),
    (error) => failTracking(`No se pudo obtener el GPS: ${error.message}`),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
    );
  };

  const begin = async () => {
    setSuccessMessage("");
    try {
    await stopGpsWatch();
    pointsRef.current = [];
    distanceRef.current = 0;
    elapsedBeforePauseRef.current = 0;
    setPoints([]);
    setDistanceMeters(0);
    setSeconds(0);
    statusRef.current = "recording";
    setStatus("recording");
    startedAtRef.current = Date.now();
    await startGpsWatch();
    } catch (error) {
    startedAtRef.current = null;
    statusRef.current = "idle";
    setStatus("idle");
    reportError(error instanceof Error ? error.message : "No se pudo iniciar el GPS.");
    }
  };

  const pauseRecording = async () => {
    if (startedAtRef.current !== null) {
    elapsedBeforePauseRef.current += Date.now() - startedAtRef.current;
    startedAtRef.current = null;
    }
    statusRef.current = "paused";
    setStatus("paused");
    setSeconds(Math.floor(elapsedBeforePauseRef.current / 1000));
    try {
    await stopGpsWatch();
    } catch (error) {
    startedAtRef.current = Date.now();
    statusRef.current = "recording";
    setStatus("recording");
    reportError(error instanceof Error ? error.message : "No se pudo pausar el GPS.");
    }
  };

  const resumeRecording = async () => {
    statusRef.current = "recording";
    setStatus("recording");
    startedAtRef.current = Date.now();
    try {
    await startGpsWatch();
    } catch (error) {
    startedAtRef.current = null;
    statusRef.current = "paused";
    setStatus("paused");
    reportError(error instanceof Error ? error.message : "No se pudo reanudar el GPS.");
    }
  };

  const finish = async () => {
    const elapsedSeconds = Math.floor((
    elapsedBeforePauseRef.current
    + (startedAtRef.current === null ? 0 : Date.now() - startedAtRef.current)
    ) / 1000);
    if (points.length < 2 || distanceMeters < 10 || elapsedSeconds < 1) {
      reportError("Registra al menos dos puntos GPS válidos antes de guardar.");
      return;
    }
    setSaving(true);
    try {
    await stopGpsWatch();
    startedAtRef.current = null;
    elapsedBeforePauseRef.current = elapsedSeconds * 1000;
    statusRef.current = "paused";
    setStatus("paused");
      const result = await saveActivity({
        title: title.trim() || `${sportMeta.label} GPS`,
        description: "Actividad registrada con GPS.",
        sport,
        distanceKm: distanceMeters / 1000,
      durationSeconds: elapsedSeconds,
        route: points,
        source: "strava_actividad",
      });
    statusRef.current = "idle";
      setStatus("idle");
      setSeconds(0);
      setDistanceMeters(0);
      distanceRef.current = 0;
      pointsRef.current = [];
    elapsedBeforePauseRef.current = 0;
      setPoints([]);
      setTitle("");
      setSuccessMessage(result.warning || "Actividad guardada con datos GPS.");
    } catch (saveError) {
      reportError(saveError instanceof Error ? saveError.message : "No se pudo guardar la actividad.");
    } finally {
      setSaving(false);
    }
  };

  const pace = distanceMeters > 0 ? (seconds / 60) / (distanceMeters / 1000) : 0;
  const lastPoint = points[points.length - 1];
  const mapCenter: [number, number] = lastPoint
    ? [lastPoint.lat, lastPoint.lon]
    : DEFAULT_MAP_CENTER;
  const routePoints = points.map(({ lat, lon }) => ({ lat, lon }));
  const routes = routePoints.length > 1 ? [{ id: -1, points: routePoints }] : [];

  return (
    <div className="record-screen">
      <div className="record-map">
        <div className="record-map-canvas">
          <RealRouteMap
            center={mapCenter}
            routes={routes}
            activeRouteId={routes.length ? -1 : null}
            userLocation={lastPoint ? mapCenter : null}
            followUser={status === "recording"}
          />
        </div>
        <div className="record-topbar">
          <button type="button" className="record-circle" onClick={() => setExpanded((value) => !value)} aria-label="Contraer controles">⌄</button>
          <span className="record-trial-label">VISTA PREVIA LIMITADA</span>
          <button type="button" className="record-circle" onClick={() => setExpanded((value) => !value)} aria-label="Configuración"><Settings size={17} /></button>
        </div>
        <div className="record-map-tools">
          <button type="button" className="record-circle" aria-label="Capas"><MapIcon size={17} /><small>2</small></button>
          <button type="button" className="record-circle">3D</button>
          <button type="button" className="record-circle" aria-label="Centrar ubicación"><LocateFixed size={17} /></button>
        </div>
        <div className={`record-panel ${expanded ? "expanded" : ""}`}>
          <button type="button" className="sheet-handle-button" onClick={() => setExpanded((value) => !value)} aria-label="Expandir opciones" />
          <div className="record-panel-heading">
            <label className="sport-select"><span>{sportMeta.emoji}</span><select value={sport} onChange={(event) => setSport(event.target.value as SportId)} disabled={status !== "idle"}>{SPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
            <button type="button" className="icon-button" onClick={() => setExpanded((value) => !value)} aria-label="Más opciones">↗</button>
          </div>
          <div className="record-metrics">
            <div><span>Duración</span><strong>{formatTime(seconds)}</strong></div>
            <div><span>Parcial prom. (/km)</span><strong>{pace ? `${pace.toFixed(1)} min` : "-:--"}</strong></div>
            <div><span>Distancia (km)</span><strong>{(distanceMeters / 1000).toFixed(2)}</strong></div>
          </div>
          {status === "idle" ? (
            <button type="button" className="record-start" onClick={begin}><Play size={22} fill="currentColor" /> Iniciar GPS</button>
          ) : (
            <div className="record-controls">
              {status === "recording"
                ? <button type="button" className="record-pause" onClick={() => { void pauseRecording(); }} aria-label="Pausar"><Pause size={20} fill="currentColor" /></button>
                : <button type="button" className="record-pause" onClick={() => { void resumeRecording(); }} aria-label="Continuar"><Play size={20} fill="currentColor" /></button>}
              <button type="button" className="record-save" onClick={finish} disabled={saving}><Square size={16} fill="currentColor" /> {saving ? "Guardando…" : "Finalizar y guardar"}</button>
            </div>
          )}
          <button type="button" className="button-outline record-route-button" onClick={onOpenMaps}><Check size={15} /> Añadir ruta</button>
          {accuracy !== null && <p className="gps-accuracy"><Crosshair size={13} /> Precisión GPS: ±{Math.round(accuracy)} m</p>}
          {expanded && <div className="record-options"><label><input type="checkbox" /> Compartir ubicación en tiempo real</label><label><input type="checkbox" /> Seguir las vueltas automáticamente</label><button type="button" onClick={() => reportError("Conecta un sensor compatible desde la configuración del dispositivo.")}>Añadir un sensor</button><button type="button" onClick={() => reportError("Las opciones de privacidad se aplican al guardar cada actividad.")}>Configuración y privacidad</button></div>}
        </div>
      </div>
      <label className="record-title-input">Nombre de actividad<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Rodaje por el parque" /></label>
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}
    </div>
  );
}
