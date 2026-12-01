import type { SportId } from "../types/app";

export const SPORTS: { id: SportId; label: string; emoji: string }[] = [
  { id: "correr", label: "Carrera", emoji: "🏃" },
  { id: "carrera-montana", label: "Carrera de montaña", emoji: "⛰️" },
  { id: "caminata", label: "Caminata", emoji: "🚶" },
  { id: "senderismo", label: "Senderismo", emoji: "🥾" },
  { id: "ciclismo", label: "Vuelta ciclista", emoji: "🚴" },
  { id: "mtb", label: "Bicicleta de montaña", emoji: "🚵" },
  { id: "gravel", label: "Bicicleta para grava", emoji: "🚲" },
  { id: "natacion", label: "Natación", emoji: "🏊" },
  { id: "remo", label: "Remo", emoji: "🚣" },
  { id: "kayak", label: "Kayak", emoji: "🛶" },
  { id: "entrenamiento", label: "Entrenamiento funcional", emoji: "💪" },
  { id: "patinaje", label: "Patinaje", emoji: "🛼" },
];
