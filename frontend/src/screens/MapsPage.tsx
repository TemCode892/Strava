"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Bookmark, LocateFixed, MapPin, Route as RouteIcon, Search, X } from "lucide-react";
import { PageTitle } from "../components/Ui";
import { PremiumLockAction } from "../components/PremiumGate";
import { useAppState } from "../context/AppStateContext";
import { SPORTS } from "../data/fixtures";
import { DEFAULT_MAP_ROUTES } from "../data/default-routes";
import { getCurrentCoordinates } from "../lib/location";
import type { PlannedRoute, SportId } from "../types/app";

const RealRouteMap = dynamic(
  () => import("../components/RealRouteMap").then((module) => module.RealRouteMap),
  { ssr: false, loading: () => <div className="map-loading">Cargando mapa…</div> },
);

const ROUTE_SPORTS: SportId[] = ["correr", "ciclismo", "caminata", "senderismo"];
const DEFAULT_CENTER: [number, number] = [-34.6037, -58.3816];

interface SearchPlace {
  display_name: string;
  lat: string;
  lon: string;
}

interface RoutingResponse {
  code: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
  }[];
}

function RouteCard({
  route,
  active,
  saved,
  onSelect,
  onToggleSave,
  canSave,
  premiumActive,
  onUpgrade,
}: {
  route: PlannedRoute;
  active: boolean;
  saved: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
  canSave: boolean;
  premiumActive: boolean;
  onUpgrade: () => void;
}) {
  return (
    <article className={`route-card route-result ${active ? "route-active" : ""}`}>
      <button type="button" className="route-result-select" onClick={onSelect}>
        <span className="route-result-pin"><MapPin size={16} /></span>
        <span className="route-result-main">
          <strong>{route.name}</strong>
          <small>{route.city || route.sport} · {route.difficulty}</small>
          <span className="route-metrics">
            <span>{route.distanceKm.toFixed(2)} km</span>
            <span>{route.durationMinutes ?? "—"} min</span>
            <span>{route.pace || `${route.elevationM} m desnivel`}</span>
          </span>
        </span>
      </button>
      {canSave && !premiumActive ? (
        <PremiumLockAction feature="Guardar rutas" onUpgrade={onUpgrade} />
      ) : (
        <button
          type="button"
          className={`icon-button ${saved ? "is-saved" : ""}`}
          aria-label={saved ? "Quitar de guardados" : "Guardar ruta"}
          disabled={!canSave}
          title={canSave ? "Guardar ruta" : "Las rutas de ejemplo no se guardan en la cuenta"}
          onClick={onToggleSave}
        >
          <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
        </button>
      )}
    </article>
  );
}

async function currentPosition(): Promise<[number, number]> {
  const position = await getCurrentCoordinates();
  return [position.latitude, position.longitude];
}

export function MapsPage({ onUpgrade }: { onUpgrade: () => void }) {
  const {
    profile,
    premiumActive,
    plannedRoutes,
    savedRouteIds,
    refreshRoutes,
    createPlannedRoute,
    toggleSavedRoute,
    reportError,
  } = useAppState();
  const allRoutes = useMemo(() => [...DEFAULT_MAP_ROUTES, ...plannedRoutes], [plannedRoutes]);
  const [sport, setSport] = useState<SportId>("correr");
  const [query, setQuery] = useState("");
  const [showSaved, setShowSaved] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState<number | null>(null);
  const [createRouteOpen, setCreateRouteOpen] = useState(false);
  const [origin, setOrigin] = useState<[number, number] | null>(null);
  const [destination, setDestination] = useState<[number, number] | null>(null);
  const [destinationName, setDestinationName] = useState("");
  const [placeQuery, setPlaceQuery] = useState("");
  const [places, setPlaces] = useState<SearchPlace[]>([]);
  const [pickMode, setPickMode] = useState<"origin" | "destination" | null>(null);
  const [previewRoute, setPreviewRoute] = useState<PlannedRoute | null>(null);
  const [routeName, setRouteName] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const sportMeta = SPORTS.find((item) => item.id === sport)!;
  const routes = useMemo(() => allRoutes.filter((route) =>
    route.points.length > 1
      && route.sport === sport
      && (!showSaved || savedRouteIds.includes(route.id))
      && `${route.name} ${route.city} ${route.description}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  ), [allRoutes, query, savedRouteIds, showSaved, sport]);
  const activeRoute = routes.find((route) => route.id === activeRouteId) || routes[0] || null;
  const mapRoutes = useMemo(
    () => previewRoute ? [previewRoute] : activeRoute ? [activeRoute] : [],
    [activeRoute, previewRoute],
  );
  const plannerRoutes = useMemo(() => previewRoute ? [previewRoute] : [], [previewRoute]);
  const center: [number, number] = origin
    || (activeRoute?.points[0] ? [activeRoute.points[0].lat, activeRoute.points[0].lon] : DEFAULT_CENTER);

  const locate = async () => {
    try {
      const position = await currentPosition();
      setOrigin(position);
      setPickMode(null);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo obtener tu ubicación.");
    }
  };

  const searchPlaces = async () => {
    const term = placeQuery.trim();
    if (term.length < 3) {
      reportError("Escribe al menos tres caracteres para buscar un lugar.");
      return;
    }
    setSearchingPlaces(true);
    try {
      const params = new URLSearchParams({ q: term, format: "jsonv2", limit: "5", addressdetails: "1" });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      if (!response.ok) throw new Error(`El buscador de lugares respondió HTTP ${response.status}.`);
      const results = await response.json() as SearchPlace[];
      setPlaces(results);
      if (results.length === 0) reportError("No se encontraron lugares. Prueba con otra búsqueda.");
    } catch (error) {
      reportError(error instanceof Error ? `No se pudieron buscar lugares: ${error.message}` : "No se pudieron buscar lugares.");
    } finally {
      setSearchingPlaces(false);
    }
  };

  const selectPlace = (place: SearchPlace) => {
    setDestination([Number(place.lat), Number(place.lon)]);
    setDestinationName(place.display_name);
    setPlaces([]);
    setPreviewRoute(null);
    setPickMode(null);
  };

  const calculateRoute = async () => {
    if (!origin || !destination) {
      reportError("Indica un punto de inicio y un destino para calcular el recorrido.");
      return;
    }
    setBusy(true);
    try {
      const profileName = sport === "ciclismo" ? "routed-bike" : "routed-foot";
      const coordinates = `${origin[1]},${origin[0]};${destination[1]},${destination[0]}`;
      const url = `https://routing.openstreetmap.de/${profileName}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&alternatives=true`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`El servicio de rutas respondió HTTP ${response.status}.`);
      const result = await response.json() as RoutingResponse;
      const route = result.routes?.[0];
      if (result.code !== "Ok" || !route || route.geometry.coordinates.length < 2) {
        throw new Error("No se encontró un recorrido transitable entre esos puntos.");
      }
      const points = route.geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));
      const distanceKm = route.distance / 1000;
      const difficulty: PlannedRoute["difficulty"] = distanceKm < 5 ? "facil" : distanceKm < 12 ? "media" : "dificil";
      setPreviewRoute({
        id: -1,
        creatorId: profile?.id || 0,
        name: routeName.trim() || `Ruta a ${destinationName.split(",")[0] || "destino"}`,
        description: "Trazado calculado sobre la red vial de OpenStreetMap.",
        city: destinationName,
        sport,
        distanceKm,
        elevationM: 0,
        difficulty,
        points,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo calcular el recorrido.");
    } finally {
      setBusy(false);
    }
  };

  const saveRoute = async () => {
    if (!previewRoute) return;
    setBusy(true);
    try {
      const createdRouteId = await createPlannedRoute({ ...previewRoute, name: routeName.trim() || previewRoute.name });
      setCreateRouteOpen(false);
      setPreviewRoute(null);
      setDestination(null);
      setOrigin(null);
      setRouteName("");
      await refreshRoutes();
      setActiveRouteId(createdRouteId);
      reportError("");
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo guardar la ruta: ${error.message}` : "No se pudo guardar la ruta.");
    } finally {
      setBusy(false);
    }
  };

  const handleMapClick = (point: [number, number]) => {
    if (pickMode === "origin") setOrigin(point);
    if (pickMode === "destination") {
      setDestination(point);
      setDestinationName(`${point[0].toFixed(5)}, ${point[1].toFixed(5)}`);
      setPreviewRoute(null);
    }
    setPickMode(null);
  };

  return (
    <div className="page-stack map-page">
      <PageTitle title="Mapas" subtitle="Mapas reales y recorridos trazados sobre calles." />

      <div className="map-controls">
        <label className="sport-select">
          <span className="sr-only">Deporte</span>
          <select value={sport} onChange={(event) => { setSport(event.target.value as SportId); setActiveRouteId(null); }}>
            {ROUTE_SPORTS.map((id) => {
              const item = SPORTS.find((option) => option.id === id)!;
              return <option value={id} key={id}>{item.emoji} {item.label}</option>;
            })}
          </select>
        </label>
        <label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar ruta guardada" /></label>
      </div>

      <div className="route-map real-map-frame">
        <RealRouteMap center={center} routes={mapRoutes} activeRouteId={activeRoute?.id} userLocation={origin} />
        <span className="map-location"><MapPin size={14} /> OpenStreetMap</span>
        {premiumActive
          ? <button type="button" className="map-create-button" onClick={() => setCreateRouteOpen(true)}><RouteIcon size={16} /> Crear ruta real</button>
          : <span className="map-create-button"><PremiumLockAction feature="Crear y compartir rutas" onUpgrade={onUpgrade} /></span>}
      </div>

      <section>
        <div className="section-title-row">
          <div><h2>Rutas de la comunidad</h2><p className="subtle-copy">{routes.length} recorridos públicos para {sportMeta.label.toLowerCase()}</p></div>
          {premiumActive
            ? <button type="button" className={`filter-chip ${showSaved ? "selected" : ""}`} onClick={() => setShowSaved((value) => !value)}>Guardadas</button>
            : <PremiumLockAction feature="Tus rutas guardadas" onUpgrade={onUpgrade} />}
        </div>
        <label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filtrar por nombre o ciudad" /></label>
        <div className="route-suggestions-scroll" aria-label="Rutas guardadas por la comunidad">
          {routes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              active={activeRoute?.id === route.id}
              saved={savedRouteIds.includes(route.id)}
              canSave={!route.isSample}
              premiumActive={premiumActive}
              onUpgrade={onUpgrade}
              onSelect={() => { setActiveRouteId(route.id); setPreviewRoute(null); }}
              onToggleSave={() => void toggleSavedRoute(route.id).catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudo guardar la ruta."))}
            />
          ))}
          {routes.length === 0 && <p className="muted-panel">{showSaved ? "No tienes rutas guardadas de este deporte." : "Todavía no hay rutas reales compartidas. Crea la primera con tu GPS y un destino."}</p>}
        </div>
      </section>

      {createRouteOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => { setCreateRouteOpen(false); setPreviewRoute(null); }}>
          <section className="bottom-sheet route-planner-sheet" role="dialog" aria-modal="true" aria-labelledby="create-route-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-top"><div className="sheet-handle" /><button className="icon-button" type="button" aria-label="Cerrar" onClick={() => { setCreateRouteOpen(false); setPreviewRoute(null); }}><X size={18} /></button></div>
            <h2 id="create-route-title">Planificar un recorrido real</h2>
            <p className="subtle-copy">Usa tu GPS o marca los puntos en el mapa. El trazado se calcula sobre calles y senderos cartografiados.</p>
            <div className="map-route-fields">
              <button type="button" className="button-outline compact" onClick={() => void locate()}><LocateFixed size={15} /> Usar mi ubicación como inicio</button>
              <button type="button" className={`button-outline compact ${pickMode === "origin" ? "selected" : ""}`} onClick={() => setPickMode("origin")}>Marcar inicio en el mapa</button>
              <button type="button" className={`button-outline compact ${pickMode === "destination" ? "selected" : ""}`} onClick={() => setPickMode("destination")}>Marcar destino en el mapa</button>
            </div>
            <div className="map-controls">
              <label className="search-field"><Search size={16} /><input value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void searchPlaces(); } }} placeholder="Buscar destino o dirección" /></label>
              <button type="button" className="button-primary compact" disabled={searchingPlaces} onClick={() => void searchPlaces()}>{searchingPlaces ? "Buscando…" : "Buscar"}</button>
            </div>
            {places.length > 0 && <div className="route-place-results">{places.map((place) => <button key={`${place.lat}-${place.lon}`} type="button" onClick={() => selectPlace(place)}>{place.display_name}</button>)}</div>}
            <p className="subtle-copy">{origin ? `Inicio: ${origin[0].toFixed(5)}, ${origin[1].toFixed(5)}` : "Inicio sin seleccionar"} · {destinationName || (destination ? `${destination[0].toFixed(5)}, ${destination[1].toFixed(5)}` : "Destino sin seleccionar")}</p>
            <div className="route-map real-map-frame planner-map">
              <RealRouteMap center={center} routes={plannerRoutes} userLocation={origin} destination={destination} onMapClick={handleMapClick} />
              {pickMode && <span className="map-pick-hint">Toca el mapa para marcar el {pickMode === "origin" ? "inicio" : "destino"}</span>}
            </div>
            {previewRoute && <p className="route-calculated-metrics">{previewRoute.distanceKm.toFixed(2)} km · {previewRoute.points.length} puntos GPS del trazado</p>}
            <label className="route-name-field">Nombre del recorrido<input value={routeName} onChange={(event) => setRouteName(event.target.value)} placeholder={previewRoute?.name || "Ej. Costanera al parque"} /></label>
            <div className="sheet-actions">
              <button type="button" className="button-outline" disabled={busy} onClick={() => void calculateRoute()}>{busy ? "Calculando…" : "Calcular trazado"}</button>
              <button type="button" className="button-primary" disabled={busy || !previewRoute} onClick={() => void saveRoute()}>{busy ? "Guardando…" : "Guardar y compartir"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
