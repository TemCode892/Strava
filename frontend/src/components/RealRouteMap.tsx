"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

interface RealRouteMapProps {
  center: [number, number];
  routes: MapRoute[];
  activeRouteId?: number | null;
  userLocation?: [number, number] | null;
  destination?: [number, number] | null;
  onMapClick?: (point: [number, number]) => void;
  followUser?: boolean;
}

export interface MapRoute {
  id: number;
  points: { lat: number; lon: number }[];
}

function MapViewport({
  center,
  routes,
  followUser,
}: {
  center: [number, number];
  routes: MapRoute[];
  followUser: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    if (followUser) {
      map.setView(center, Math.max(map.getZoom(), 15), { animate: false });
      return;
    }

    const points = routes.flatMap((route) => route.points.map((point) => [point.lat, point.lon] as [number, number]));
    if (points.length > 1) {
      map.fitBounds(points, { padding: [24, 24], maxZoom: 15 });
    } else {
      map.setView(center, 13);
    }
  }, [center, followUser, map, routes]);
  return null;
}

function MapClick({ onClick }: { onClick?: (point: [number, number]) => void }) {
  useMapEvents({
    click(event) {
      onClick?.([event.latlng.lat, event.latlng.lng]);
    },
  });
  return null;
}

export function RealRouteMap({
  center,
  routes,
  activeRouteId,
  userLocation,
  destination,
  onMapClick,
  followUser = false,
}: RealRouteMapProps) {
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom className="real-route-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapViewport center={center} routes={routes} followUser={followUser} />
      <MapClick onClick={onMapClick} />
      {routes.map((route) => route.points.length > 1 ? (
        <Polyline
          key={route.id}
          positions={route.points.map((point) => [point.lat, point.lon])}
          pathOptions={{
            color: route.id === activeRouteId ? "#fc4c02" : "#3887be",
            weight: route.id === activeRouteId ? 6 : 4,
            opacity: route.id === activeRouteId ? 0.95 : 0.65,
          }}
        />
      ) : null)}
      {userLocation && <CircleMarker center={userLocation} radius={8} pathOptions={{ color: "#fff", fillColor: "#1687ff", fillOpacity: 1 }} />}
      {destination && <CircleMarker center={destination} radius={8} pathOptions={{ color: "#fff", fillColor: "#fc4c02", fillOpacity: 1 }} />}
    </MapContainer>
  );
}
