"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";

export interface StoreLocationPoint {
  nombre: string;
  direccion: string;
  latitud: number;
  longitud: number;
  url_mapa: string;
}

function FitLocations({ locations }: { locations: StoreLocationPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (locations.length) {
      map.fitBounds(locations.map((location) => [location.latitud, location.longitud]), { padding: [24, 24], maxZoom: 15 });
    }
  }, [locations, map]);
  return null;
}

export default function StoreLocationsMap({ locations }: { locations: StoreLocationPoint[] }) {
  const center: [number, number] = locations.length
    ? [locations[0].latitud, locations[0].longitud]
    : [-34.6037, -58.3816];
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom className="store-locations-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitLocations locations={locations} />
      {locations.map((location) => (
        <CircleMarker key={location.url_mapa} center={[location.latitud, location.longitud]} radius={8} pathOptions={{ color: "#fff", fillColor: "#fc4c02", fillOpacity: 1 }}>
          <Popup>
            <strong>{location.nombre}</strong><br />
            {location.direccion}<br />
            <a href={location.url_mapa} target="_blank" rel="noopener noreferrer">Ver en OpenStreetMap</a>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
