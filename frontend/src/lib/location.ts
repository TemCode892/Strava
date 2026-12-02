import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export interface DeviceCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export async function requestPreciseLocationPermission(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const permission = await Geolocation.requestPermissions({ permissions: ["location"] });
  if (permission.location !== "granted") {
    throw new Error("Concede permiso de ubicación precisa para registrar la actividad.");
  }
}

export async function getCurrentCoordinates(): Promise<DeviceCoordinates> {
  if (Capacitor.isNativePlatform()) {
    await requestPreciseLocationPermission();
    const position = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000,
    });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
    };
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Este dispositivo no ofrece geolocalización.");
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
      }),
      (error) => reject(new Error(error.message || "No se pudo obtener la ubicación.")),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}
