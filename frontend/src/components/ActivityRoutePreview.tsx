"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { Activity } from "../types/app";

const RealRouteMap = dynamic(
  () => import("./RealRouteMap").then((module) => module.RealRouteMap),
  { ssr: false, loading: () => <div className="map-loading">Cargando mapa…</div> },
);

export function ActivityRoutePreview({ activity }: { activity: Activity }) {
  const [expanded, setExpanded] = useState(false);
  const points = useMemo(
    () => (activity.rutaGPS || [])
      .filter((point) =>
        Number.isFinite(point.lat)
        && Number.isFinite(point.lon)
        && point.lat >= -90
        && point.lat <= 90
        && point.lon >= -180
        && point.lon <= 180,
      )
      .map(({ lat, lon }) => ({ lat, lon })),
    [activity.rutaGPS],
  );

  if (points.length < 2) return null;

  const lastPoint = points[points.length - 1];
  const center: [number, number] = [lastPoint.lat, lastPoint.lon];

  return (
    <div className="activity-route-preview">
      <button
        type="button"
        className="text-action activity-route-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded ? "Ocultar recorrido" : "Ver recorrido GPS"}
      </button>
      {expanded && (
        <div className="activity-route-map">
          <RealRouteMap
            center={center}
            routes={[{ id: activity.id, points }]}
            activeRouteId={activity.id}
          />
        </div>
      )}
    </div>
  );
}
