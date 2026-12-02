export const MAIN_TABS = ["inicio", "mapas", "registrar", "grupos", "tu"] as const;

export type MainTab = (typeof MAIN_TABS)[number];
export type SportId =
  | "correr"
  | "carrera-montana"
  | "caminata"
  | "senderismo"
  | "ciclismo"
  | "mtb"
  | "gravel"
  | "natacion"
  | "remo"
  | "kayak"
  | "entrenamiento"
  | "patinaje";

export type ScreenId =
  | MainTab
  | "buscar"
  | "notificaciones"
  | "mensajes"
  | "chat"
  | "calendario"
  | "estadisticas"
  | "equipamiento"
  | "trofeos"
  | "recompensas"
  | "eventos"
  | "segmentos"
  | "premium"
  | "seguidores"
  | "siguiendo";

export interface UserProfile {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  edad: number;
  ciudad: string;
  biografia: string;
  foto: string | null;
}

export interface Athlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad: string;
  biografia: string;
  esSeguido: boolean;
  foto?: string | null;
}

export interface Activity {
  id: number;
  usuarioId: number;
  titulo: string;
  descripcion: string;
  deporte: string;
  distanciaKm: number;
  duracionSeg: number;
  fecha: string;
  foto: string | null;
  kudos: number;
  comentariosCount: number;
  rutaGPS?: { lat: number; lon: number; elapsed_seconds?: number | null }[] | null;
}

export interface Wallet {
  saldo_disponible: number;
  stravacoins_proximos_a_vencer_7_dias: number;
  puede_canjear_hoy: boolean;
}

export interface Reward {
  id: number;
  comercioId: number;
  comercio: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  costo: number;
  latitud: number | null;
  longitud: number | null;
  esMock: boolean;
}

export interface Redemption {
  id: number;
  comercio: string;
  recompensa: string;
  costo: number;
  codigo: string;
  fecha: string;
  expira: string;
}

export interface RouteSuggestion {
  id: string;
  sport: SportId;
  name: string;
  distanceKm: number;
  elevationM: number;
  difficulty: "Fácil" | "Moderada" | "Difícil";
  durationMinutes: number;
  surface: string;
  path: string;
}

export interface PlannedRoute {
  id: number;
  creatorId: number;
  name: string;
  description: string;
  city: string;
  sport: SportId;
  distanceKm: number;
  elevationM: number;
  difficulty: "facil" | "media" | "dificil";
  points: { lat: number; lon: number; ele?: number | null }[];
  createdAt: string;
  durationMinutes?: number;
  pace?: string;
  isSample?: boolean;
}

export interface Club {
  id: string;
  name: string;
  sport: SportId;
  location: string;
  members: number;
  description: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  date: string;
  location: string;
  distance: string;
  participants: number;
  category: "club" | "race";
}

export interface Equipment {
  id: number;
  name: string;
  brand: string;
  model: string;
  type: "zapatillas" | "bicicleta" | "reloj" | "otro";
  distanceKm: number;
  maxDistanceKm: number;
  isPrimary: boolean;
  addedAt: string;
}

export interface ChatContact {
  id: number;
  name: string;
  lastMessage: string;
  sentAt: string;
}

export interface ChatMessage {
  id: number;
  senderId: number;
  recipientId: number;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface MessageConversation extends ChatContact {
  unreadCount: number;
}

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface AppRoute {
  screen: ScreenId;
  chatContactId?: number;
  publicAthleteId?: number;
}
