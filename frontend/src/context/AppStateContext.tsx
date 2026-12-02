"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getApiBaseUrl,
  ApiError,
  apiRequest,
  apiRequestWithRetry,
  type ApiRequestOptions,
} from "../lib/api";
import type {
  Activity,
  AppNotification,
  Athlete,
  ChatMessage,
  Equipment,
  MessageConversation,
  PlannedRoute,
  Redemption,
  Reward,
  UserProfile,
  Wallet,
} from "../types/app";

interface ApiUser {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  edad: number;
  ciudad?: string | null;
  biografia?: string | null;
  foto_url?: string | null;
  peso_kg?: number | null;
}

interface ApiAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad?: string | null;
  biografia?: string | null;
  foto_url?: string | null;
}

interface ApiActivity {
  id: number;
  usuario_id: number;
  titulo: string;
  descripcion?: string | null;
  tipo_deporte: string;
  distancia_metros: number;
  duracion_segundos: number;
  fecha_creacion: string;
  ruta_gps?: { lat: number; lon: number; elapsed_seconds?: number | null }[] | null;
  foto_url?: string | null;
  kudos_count?: number;
  comentarios_count?: number;
}

interface ApiCommerce {
  id: number;
  nombre: string;
  rubro: string;
  latitud?: number | null;
  longitud?: number | null;
  recompensas: {
    id: number;
    titulo: string;
    descripcion?: string | null;
    costo_stravacoins: number;
  }[];
}

interface ApiVoucher {
  canje_id: number;
  comercio: string;
  recompensa: string;
  stravacoins_gastados: number;
  codigo_validacion_vivo: string;
  fecha_canje: string;
  expira_validacion_en: string;
}

interface ApiEquipment {
  id: number;
  tipo: Equipment["type"];
  nombre: string;
  marca: string;
  modelo: string;
  distancia_acumulada_km: number;
  distancia_maxima_metros: number;
  es_principal: boolean;
  fecha_creacion: string;
}

interface ApiRoute {
  id: number;
  creador_id: number;
  nombre: string;
  descripcion?: string | null;
  ciudad?: string | null;
  tipo_deporte: string;
  distancia_metros: number;
  desnivel_positivo_metros: number;
  dificultad: PlannedRoute["difficulty"];
  trazado_gps?: PlannedRoute["points"] | null;
  fecha_creacion: string;
}

interface ApiMessage {
  id: number;
  remitente_id: number;
  destinatario_id: number;
  contenido: string;
  leido: boolean;
  fecha_creacion: string;
}

interface ApiConversation {
  interlocutor_id: number;
  nombre_interlocutor: string;
  apellido_interlocutor: string;
  ultimo_mensaje: string;
  ultimo_mensaje_fecha: string;
  no_leidos: number;
}

interface ApiNotification {
  id: number;
  usuario_origen_id: number;
  tipo: string;
  mensaje: string;
  leida: boolean;
  fecha_creacion: string;
}

interface ApiWallet extends Wallet {
  lotes_activos?: unknown[];
}

interface ActivityDraft {
  title: string;
  description: string;
  sport: string;
  distanceKm: number;
  durationSeconds: number;
  route: { lat: number; lon: number; elapsed_seconds?: number }[];
  source: "strava_actividad" | "registro_manual";
  activityDate?: string;
  photo?: File | null;
}

interface RegistrationData {
  nombre: string;
  apellido: string;
  correo: string;
  contrasena: string;
  edad: number;
  ciudad: string;
}

interface AppState {
  apiBaseUrl: string;
  authReady: boolean;
  authenticated: boolean;
  loading: boolean;
  premiumActive: boolean;
  profile: UserProfile | null;
  athletes: Athlete[];
  activities: Activity[];
  ownActivities: Activity[];
  followedIds: number[];
  followerIds: number[];
  wallet: Wallet;
  rewards: Reward[];
  redemptions: Redemption[];
  equipment: Equipment[];
  plannedRoutes: PlannedRoute[];
  savedRouteIds: number[];
  conversations: MessageConversation[];
  notifications: AppNotification[];
  ranking: { id: number; name: string; km: number; coins: number }[];
  error: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (data: RegistrationData) => Promise<void>;
  signOut: () => void;
  refresh: () => Promise<void>;
  refreshPremiumStatus: (status?: { activo: boolean }) => Promise<boolean>;
  toggleFollow: (athleteId: number) => Promise<void>;
  saveActivity: (activity: ActivityDraft) => Promise<{ warning?: string }>;
  saveProfile: (data: Partial<Pick<UserProfile, "nombre" | "apellido" | "ciudad" | "biografia">>) => Promise<void>;
  saveProfilePhoto: (photo: File) => Promise<void>;
  redeem: (reward: Reward, latitude: number, longitude: number) => Promise<Redemption>;
  addEquipment: (data: { tipo: Equipment["type"]; nombre: string; marca: string; modelo: string; distancia_maxima_km: number }) => Promise<void>;
  removeEquipment: (id: number) => Promise<void>;
  refreshRoutes: () => Promise<void>;
  createPlannedRoute: (route: Omit<PlannedRoute, "id" | "creatorId" | "createdAt">) => Promise<number>;
  toggleSavedRoute: (routeId: number) => Promise<void>;
  refreshConversations: () => Promise<MessageConversation[]>;
  loadMessages: (contactId: number) => Promise<ChatMessage[]>;
  sendMessage: (contactId: number, text: string) => Promise<ChatMessage>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (notificationId: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  requestApi: <T>(path: string, options?: ApiRequestOptions) => Promise<T>;
  reportError: (message: string) => void;
  clearError: () => void;
}

interface AccountSnapshot {
  version: 1;
  profile: UserProfile;
  athletes: Athlete[];
  activities: Activity[];
  followedIds: number[];
  followerIds: number[];
  wallet: Wallet;
  rewards: Reward[];
  redemptions: Redemption[];
  equipment: Equipment[];
  plannedRoutes: PlannedRoute[];
  savedRouteIds: number[];
  conversations: MessageConversation[];
  notifications: AppNotification[];
  ranking: AppState["ranking"];
}

const EMPTY_WALLET: Wallet = {
  saldo_disponible: 0,
  stravacoins_proximos_a_vencer_7_dias: 0,
  puede_canjear_hoy: true,
};

const AppStateContext = createContext<AppState | null>(null);

function mapActivity(item: ApiActivity): Activity {
  return {
    id: item.id,
    usuarioId: item.usuario_id,
    titulo: item.titulo,
    descripcion: item.descripcion || "",
    deporte: item.tipo_deporte,
    distanciaKm: Number((item.distancia_metros / 1000).toFixed(2)),
    duracionSeg: item.duracion_segundos,
    fecha: item.fecha_creacion,
    foto: item.foto_url
      ? item.foto_url.startsWith("http")
        ? item.foto_url
        : `${getApiBaseUrl()}${item.foto_url}`
      : null,
    kudos: item.kudos_count || 0,
    comentariosCount: item.comentarios_count || 0,
    rutaGPS: item.ruta_gps || null,
  };
}

function mapConversation(item: ApiConversation): MessageConversation {
  return {
    id: item.interlocutor_id,
    name: `${item.nombre_interlocutor} ${item.apellido_interlocutor}`.trim(),
    lastMessage: item.ultimo_mensaje,
    sentAt: item.ultimo_mensaje_fecha,
    unreadCount: item.no_leidos,
  };
}

function mapNotification(item: ApiNotification): AppNotification {
  return {
    id: item.id,
    title: item.tipo === "mensaje" ? "Nuevo mensaje" : "Novedad de la comunidad",
    body: item.mensaje,
    createdAt: item.fecha_creacion,
    read: item.leida,
  };
}

const ACCOUNT_CACHE_KEY = "kino_account_snapshot_v1";

function readAccountSnapshot(): AccountSnapshot | null {
  const raw = window.localStorage.getItem(ACCOUNT_CACHE_KEY);
  if (!raw) return null;
  try {
    const snapshot = JSON.parse(raw) as AccountSnapshot;
    if (snapshot.version !== 1 || !snapshot.profile || !Array.isArray(snapshot.activities)) {
      window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
      return null;
    }
    return snapshot;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
    return null;
  }
}

function absolutePhotoUrl(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  return photoUrl.startsWith("http") ? photoUrl : `${getApiBaseUrl()}${photoUrl}`;
}

function mapApiProfile(user: ApiUser): UserProfile {
  return {
    id: user.id,
    nombre: user.nombre,
    apellido: user.apellido,
    correo: user.correo,
    edad: user.edad,
    ciudad: user.ciudad || "",
    biografia: user.biografia || "",
    foto: absolutePhotoUrl(user.foto_url),
  };
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [premiumActive, setPremiumActive] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [followedIds, setFollowedIds] = useState<number[]>([]);
  const [followerIds, setFollowerIds] = useState<number[]>([]);
  const [wallet, setWallet] = useState<Wallet>(EMPTY_WALLET);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [plannedRoutes, setPlannedRoutes] = useState<PlannedRoute[]>([]);
  const [savedRouteIds, setSavedRouteIds] = useState<number[]>([]);
  const [conversations, setConversations] = useState<MessageConversation[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [ranking, setRanking] = useState<AppState["ranking"]>([]);
  const [error, setError] = useState("");

  const loadAccount = useCallback(async (activeToken: string) => {
    const user = await apiRequestWithRetry<ApiUser>(
      "/api/usuarios/yo",
      activeToken,
      {},
      { attempts: 2, timeoutMs: 20000 },
    );
    const nextProfile = mapApiProfile(user);
    let cached = readAccountSnapshot();
    if (cached && cached.profile.id !== user.id) {
      window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
      cached = null;
      setAthletes([]);
      setActivities([]);
      setFollowedIds([]);
      setFollowerIds([]);
      setWallet(EMPTY_WALLET);
      setRewards([]);
      setRedemptions([]);
      setEquipment([]);
      setPlannedRoutes([]);
      setSavedRouteIds([]);
      setConversations([]);
      setNotifications([]);
      setRanking([]);
    }
    setProfile(nextProfile);
    setAuthReady(true);

    const request = <T,>(path: string) => apiRequestWithRetry<T>(
      path,
      activeToken,
      {},
      { attempts: 2, timeoutMs: 20000 },
    );
    const results = await Promise.allSettled([
      request<ApiAthlete[]>("/api/usuarios/"),
      request<ApiActivity[]>("/api/actividades/feed?limit=50"),
      request<ApiWallet>("/api/stravacoins/billetera"),
      request<ApiCommerce[]>("/api/stravacoins/catalogo-comercios"),
      request<{ usuario_id: number; nombre_atleta: string; km_semana: number; stravacoins_generados_semana: number }[]>(
        "/api/stravacoins/ranking-semanal",
      ),
      request<number[]>("/api/social/seguimientos"),
      request<number[]>("/api/social/seguidores"),
      request<ApiVoucher[]>("/api/stravacoins/canjes"),
      request<ApiEquipment[]>("/api/equipamiento/"),
      request<ApiRoute[]>("/api/rutas?publica=true"),
      request<number[]>("/api/rutas/mis-favoritas"),
      request<ApiConversation[]>("/api/mensajes/"),
      request<ApiNotification[]>("/api/notificaciones/"),
      request<ApiActivity[]>(`/api/actividades/usuario/${user.id}`),
    ]);

    const [
      userRowsResult,
      feedRowsResult,
      walletResult,
      commerceResult,
      rankingResult,
      followingResult,
      followerResult,
      redemptionResult,
      equipmentResult,
      routeResult,
      savedRouteResult,
      conversationResult,
      notificationResult,
      ownRowsResult,
    ] = results;
    const followingRows = followingResult.status === "fulfilled"
      ? followingResult.value
      : cached?.followedIds || [];
    const profilePatch: Partial<AccountSnapshot> = { profile: nextProfile };

    if (userRowsResult.status === "fulfilled") {
      const rows = userRowsResult.value.map((row) => ({
        id: row.id,
        nombre: row.nombre,
        apellido: row.apellido,
        ciudad: row.ciudad || "",
        biografia: row.biografia || "",
        esSeguido: followingRows.includes(row.id),
        foto: absolutePhotoUrl(row.foto_url),
      }));
      setAthletes(rows);
      profilePatch.athletes = rows;
    }

    if (followingResult.status === "fulfilled") {
      setFollowedIds(followingResult.value);
      profilePatch.followedIds = followingResult.value;
    }
    if (followerResult.status === "fulfilled") {
      setFollowerIds(followerResult.value);
      profilePatch.followerIds = followerResult.value;
    }

    if (feedRowsResult.status === "fulfilled" || ownRowsResult.status === "fulfilled") {
      const freshActivities = [
        ...(feedRowsResult.status === "fulfilled" ? feedRowsResult.value : []),
        ...(ownRowsResult.status === "fulfilled" ? ownRowsResult.value : []),
      ].map(mapActivity);
      const activitiesById = new Map<number, Activity>();
      for (const activity of cached?.activities || []) activitiesById.set(activity.id, activity);
      for (const activity of freshActivities) activitiesById.set(activity.id, activity);
      const rows = [...activitiesById.values()].sort((first, second) => Date.parse(second.fecha) - Date.parse(first.fecha));
      setActivities(rows);
      profilePatch.activities = rows;
    }

    if (walletResult.status === "fulfilled") {
      const row = walletResult.value;
      const value = {
        saldo_disponible: row.saldo_disponible,
        stravacoins_proximos_a_vencer_7_dias: row.stravacoins_proximos_a_vencer_7_dias,
        puede_canjear_hoy: row.puede_canjear_hoy,
      };
      setWallet(value);
      profilePatch.wallet = value;
    }
    if (commerceResult.status === "fulfilled") {
      const value = commerceResult.value.flatMap((commerce) =>
        commerce.recompensas.map((item) => ({
          id: item.id,
          comercioId: commerce.id,
          comercio: commerce.nombre,
          titulo: item.titulo,
          descripcion: item.descripcion || "",
          categoria: commerce.rubro,
          costo: item.costo_stravacoins,
          latitud: commerce.latitud ?? null,
          longitud: commerce.longitud ?? null,
          esMock: false,
        })),
      );
      setRewards(value);
      profilePatch.rewards = value;
    }
    if (rankingResult.status === "fulfilled") {
      const value = rankingResult.value.map((item) => ({
        id: item.usuario_id,
        name: item.nombre_atleta,
        km: item.km_semana,
        coins: item.stravacoins_generados_semana,
      }));
      setRanking(value);
      profilePatch.ranking = value;
    }
    if (redemptionResult.status === "fulfilled") {
      const value = redemptionResult.value.map((item) => ({
        id: item.canje_id,
        comercio: item.comercio,
        recompensa: item.recompensa,
        costo: item.stravacoins_gastados,
        codigo: item.codigo_validacion_vivo,
        fecha: item.fecha_canje,
        expira: item.expira_validacion_en,
      }));
      setRedemptions(value);
      profilePatch.redemptions = value;
    }
    if (equipmentResult.status === "fulfilled") {
      const value = equipmentResult.value.map((item) => ({
        id: item.id,
        name: item.nombre,
        brand: item.marca,
        model: item.modelo,
        type: item.tipo,
        distanceKm: item.distancia_acumulada_km,
        maxDistanceKm: item.distancia_maxima_metros / 1000,
        isPrimary: item.es_principal,
        addedAt: item.fecha_creacion,
      }));
      setEquipment(value);
      profilePatch.equipment = value;
    }
    if (routeResult.status === "fulfilled") {
      const value = routeResult.value.map((item) => ({
        id: item.id,
        creatorId: item.creador_id,
        name: item.nombre,
        description: item.descripcion || "",
        city: item.ciudad || "",
        sport: item.tipo_deporte as PlannedRoute["sport"],
        distanceKm: item.distancia_metros / 1000,
        elevationM: item.desnivel_positivo_metros,
        difficulty: item.dificultad,
        points: item.trazado_gps || [],
        createdAt: item.fecha_creacion,
      }));
      setPlannedRoutes(value);
      profilePatch.plannedRoutes = value;
    }
    if (savedRouteResult.status === "fulfilled") {
      setSavedRouteIds(savedRouteResult.value);
      profilePatch.savedRouteIds = savedRouteResult.value;
    }
    if (conversationResult.status === "fulfilled") {
      const value = conversationResult.value.map(mapConversation);
      setConversations(value);
      profilePatch.conversations = value;
    }
    if (notificationResult.status === "fulfilled") {
      const value = notificationResult.value.map(mapNotification);
      setNotifications(value);
      profilePatch.notifications = value;
    }

    const snapshot: AccountSnapshot = {
      version: 1,
      profile: nextProfile,
      athletes: profilePatch.athletes || cached?.athletes || [],
      activities: profilePatch.activities || cached?.activities || [],
      followedIds: profilePatch.followedIds || cached?.followedIds || [],
      followerIds: profilePatch.followerIds || cached?.followerIds || [],
      wallet: profilePatch.wallet || cached?.wallet || EMPTY_WALLET,
      rewards: profilePatch.rewards || cached?.rewards || [],
      redemptions: profilePatch.redemptions || cached?.redemptions || [],
      equipment: profilePatch.equipment || cached?.equipment || [],
      plannedRoutes: profilePatch.plannedRoutes || cached?.plannedRoutes || [],
      savedRouteIds: profilePatch.savedRouteIds || cached?.savedRouteIds || [],
      conversations: profilePatch.conversations || cached?.conversations || [],
      notifications: profilePatch.notifications || cached?.notifications || [],
      ranking: profilePatch.ranking || cached?.ranking || [],
    };
    window.localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(snapshot));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length > 0) {
      setError(`Algunas secciones no se pudieron sincronizar. ${errorMessage(failures[0].reason)}`);
    } else {
      setError("");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedToken = window.localStorage.getItem("strava_access_token");
      if (savedToken) {
        const snapshot = readAccountSnapshot();
        if (snapshot) {
          setProfile(snapshot.profile);
          setAthletes(snapshot.athletes);
          setActivities(snapshot.activities);
          setFollowedIds(snapshot.followedIds);
          setFollowerIds(snapshot.followerIds);
          setWallet(snapshot.wallet);
          setRewards(snapshot.rewards);
          setRedemptions(snapshot.redemptions);
          setEquipment(snapshot.equipment);
          setPlannedRoutes(snapshot.plannedRoutes);
          setSavedRouteIds(snapshot.savedRouteIds);
          setConversations(snapshot.conversations);
          setNotifications(snapshot.notifications);
          setRanking(snapshot.ranking);
        }
        setAuthReady(true);
        setLoading(true);
        setToken(savedToken);
      } else {
        setAuthReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      loadAccount(token)
        .then(() => {
          if (active) setAuthReady(true);
        })
        .catch((loadError: unknown) => {
          if (!active) return;
          if (loadError instanceof ApiError && loadError.status === 401) {
            window.localStorage.removeItem("strava_access_token");
            window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
            setToken(null);
            setPremiumActive(false);
            setProfile(null);
            setAthletes([]);
            setActivities([]);
            setFollowedIds([]);
            setFollowerIds([]);
            setWallet(EMPTY_WALLET);
            setRewards([]);
            setRedemptions([]);
            setEquipment([]);
            setPlannedRoutes([]);
            setSavedRouteIds([]);
            setConversations([]);
            setNotifications([]);
            setRanking([]);
            setError("Tu sesión venció. Inicia sesión para continuar.");
          } else {
            setError(errorMessage(loadError));
          }
          setAuthReady(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadAccount, token]);

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      await loadAccount(token);
    } catch (loadError) {
      setError(errorMessage(loadError));
      throw loadError;
    } finally {
      setLoading(false);
    }
  }, [loadAccount, token]);

  const signIn = useCallback(async (email: string, password: string) => {
    setError("");
    const form = new URLSearchParams({ username: email.trim(), password });
    try {
      const response = await apiRequest<{ access_token: string }>(
        "/api/autenticacion/iniciar-sesion",
        null,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form,
        },
      );
      window.localStorage.setItem("strava_access_token", response.access_token);
      setAuthReady(false);
      setPremiumActive(false);
      setToken(response.access_token);
    } catch (authError) {
      if (authError instanceof ApiError && (authError.status === 401 || authError.status === 404)) {
        throw new Error("Tu cuenta no existe o los datos no coinciden. Regístrate o revisa tu correo y contraseña.");
      }
      throw authError;
    }
  }, []);

  const signUp = useCallback(async (data: RegistrationData) => {
    setError("");
    await apiRequest<UserProfile>("/api/autenticacion/registro", null, {
      method: "POST",
      body: data,
    });
    await signIn(data.correo, data.contrasena);
  }, [signIn]);

  const signOut = useCallback(() => {
    window.localStorage.removeItem("strava_access_token");
    window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
    setPremiumActive(false);
    setToken(null);
    setProfile(null);
    setAthletes([]);
    setActivities([]);
    setFollowedIds([]);
    setFollowerIds([]);
    setWallet(EMPTY_WALLET);
    setRewards([]);
    setRedemptions([]);
    setEquipment([]);
    setPlannedRoutes([]);
    setSavedRouteIds([]);
    setConversations([]);
    setNotifications([]);
    setRanking([]);
    setError("");
    setAuthReady(true);
  }, []);

  const toggleFollow = useCallback(async (athleteId: number) => {
    if (!token) throw new Error("Inicia sesión para seguir atletas.");
    if (athleteId === profile?.id) return;
    await apiRequest<unknown>(`/api/social/seguir/${athleteId}`, token, { method: "POST" });
    const nowFollowing = !followedIds.includes(athleteId);
    const nextIds = nowFollowing
      ? [...followedIds, athleteId]
      : followedIds.filter((id) => id !== athleteId);
    setFollowedIds(nextIds);
    setAthletes((current) =>
      current.map((athlete) =>
        athlete.id === athleteId ? { ...athlete, esSeguido: nowFollowing } : athlete,
      ),
    );
  }, [followedIds, profile?.id, token]);

  const saveActivity = useCallback(async (draft: ActivityDraft) => {
    if (!token || !profile) throw new Error("Inicia sesión para registrar una actividad.");
    const saved = await apiRequest<ApiActivity>("/api/actividades/", token, {
      method: "POST",
      body: {
        titulo: draft.title.trim() || "Actividad",
        descripcion: draft.description.trim() || null,
        tipo_deporte: draft.sport,
        distancia_metros: Math.round(draft.distanceKm * 1000),
        duracion_segundos: Math.round(draft.durationSeconds),
        ruta_gps: draft.route.length >= 2 ? draft.route : null,
        fecha_actividad: draft.activityDate
          ? `${draft.activityDate}T12:00:00`
          : undefined,
      },
    });

    let savedActivity = mapActivity(saved);
    setActivities((current) => [savedActivity, ...current.filter((item) => item.id !== saved.id)]);
    let warning = "";
    if (draft.photo) {
      try {
        const formData = new FormData();
        formData.append("file", draft.photo);
        const photo = await apiRequest<{ foto_url: string }>(
          `/api/actividades/${saved.id}/foto`,
          token,
          { method: "POST", body: formData },
        );
        savedActivity = {
          ...savedActivity,
          foto: photo.foto_url.startsWith("http")
            ? photo.foto_url
            : `${getApiBaseUrl()}${photo.foto_url}`,
        };
        setActivities((current) =>
          current.map((item) => item.id === saved.id ? savedActivity : item),
        );
      } catch (photoError) {
        warning = `La actividad quedó guardada, pero la foto no se pudo subir: ${errorMessage(photoError)}`;
      }
    }
    const today = localDateKey(new Date());
    if (draft.activityDate && draft.activityDate > today) {
      if (warning) setError(warning);
      return warning ? { warning } : {};
    }
    const todayActivities = activities.filter(
      (item) => item.usuarioId === profile.id && item.fecha.slice(0, 10) === today,
    );
    const totalDistanceMeters = Math.round(
      (todayActivities.reduce((sum, item) => sum + item.distanciaKm, 0) + draft.distanceKm) * 1000,
    );
    const totalMinutes = Math.max(
      1,
      Math.ceil((todayActivities.reduce((sum, item) => sum + item.duracionSeg, 0) + draft.durationSeconds) / 60),
    );
    try {
      await apiRequest("/api/stravacoins/sincronizar-distancia", token, {
        method: "POST",
        body: {
          distancia_total_metros_dia: totalDistanceMeters,
          minutos_actividad_reportados: totalMinutes,
          deportes_detectados: [...new Set([...todayActivities.map((item) => item.deporte), draft.sport])],
          fuente_datos: draft.source,
        },
      });
      await refresh();
      if (warning) setError(warning);
      return warning ? { warning } : {};
    } catch (syncError) {
      warning = `${warning ? `${warning} ` : ""}La actividad quedó guardada, pero no se sincronizaron las KinoCoins: ${errorMessage(syncError)}`;
      setError(warning);
      return { warning };
    }
  }, [activities, profile, refresh, token]);

  const saveProfile = useCallback(async (
    data: Partial<Pick<UserProfile, "nombre" | "apellido" | "ciudad" | "biografia">>,
  ) => {
    if (!token) throw new Error("Inicia sesión para editar el perfil.");
    const updated = await apiRequest<UserProfile>("/api/usuarios/yo", token, {
      method: "PATCH",
      body: data,
    });
    setProfile(updated);
    const snapshot = readAccountSnapshot();
    if (snapshot?.profile.id === updated.id) {
      window.localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify({
        ...snapshot,
        profile: mapApiProfile(updated),
      }));
    }
  }, [token]);

  const saveProfilePhoto = useCallback(async (photo: File) => {
    if (!token || !profile) throw new Error("Inicia sesión para actualizar tu foto de perfil.");
    const formData = new FormData();
    formData.append("file", photo);
    const updated = await apiRequest<ApiUser>("/api/usuarios/yo/foto", token, {
      method: "POST",
      body: formData,
    });
    const nextProfile = mapApiProfile(updated);
    setProfile(nextProfile);
    setAthletes((current) => current.map((athlete) =>
      athlete.id === nextProfile.id ? { ...athlete, foto: nextProfile.foto } : athlete,
    ));
    const snapshot = readAccountSnapshot();
    if (snapshot?.profile.id === nextProfile.id) {
      window.localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify({
        ...snapshot,
        profile: nextProfile,
        athletes: snapshot.athletes.map((athlete) =>
          athlete.id === nextProfile.id ? { ...athlete, foto: nextProfile.foto } : athlete,
        ),
      }));
    }
  }, [profile, token]);

  const redeem = useCallback(async (reward: Reward, latitude: number, longitude: number) => {
    if (!token) throw new Error("Inicia sesión para canjear una recompensa.");
    if (reward.esMock) throw new Error("Esta recompensa es de muestra y no se puede canjear.");
    const result = await apiRequest<ApiVoucher>("/api/stravacoins/canjear", token, {
      method: "POST",
      body: {
        recompensa_id: reward.id,
        latitud_usuario: latitude,
        longitud_usuario: longitude,
      },
    });
    await refresh();
    return {
      id: result.canje_id,
      comercio: result.comercio,
      recompensa: result.recompensa,
      costo: result.stravacoins_gastados,
      codigo: result.codigo_validacion_vivo,
      fecha: result.fecha_canje,
      expira: result.expira_validacion_en,
    };
  }, [refresh, token]);

  const addEquipment = useCallback(async (data: {
    tipo: Equipment["type"];
    nombre: string;
    marca: string;
    modelo: string;
    distancia_maxima_km: number;
  }) => {
    if (!token) throw new Error("Inicia sesión para agregar equipamiento.");
    await apiRequest("/api/equipamiento/", token, {
      method: "POST",
      body: { ...data, distancia_inicial_km: 0, es_principal: equipment.length === 0 },
    });
    await refresh();
  }, [equipment.length, refresh, token]);

  const removeEquipment = useCallback(async (id: number) => {
    if (!token) throw new Error("Inicia sesión para modificar equipamiento.");
    await apiRequest(`/api/equipamiento/${id}`, token, { method: "DELETE" });
    await refresh();
  }, [refresh, token]);

  const refreshRoutes = useCallback(async () => {
    if (!token) throw new Error("Inicia sesión para cargar las rutas.");
    const [routeRows, savedRows] = await Promise.all([
      apiRequest<ApiRoute[]>("/api/rutas?publica=true", token),
      apiRequest<number[]>("/api/rutas/mis-favoritas", token),
    ]);
    setPlannedRoutes(routeRows.map((item) => ({
      id: item.id,
      creatorId: item.creador_id,
      name: item.nombre,
      description: item.descripcion || "",
      city: item.ciudad || "",
      sport: item.tipo_deporte as PlannedRoute["sport"],
      distanceKm: item.distancia_metros / 1000,
      elevationM: item.desnivel_positivo_metros,
      difficulty: item.dificultad,
      points: item.trazado_gps || [],
      createdAt: item.fecha_creacion,
    })));
    setSavedRouteIds(savedRows);
  }, [token]);

  const createPlannedRoute = useCallback(async (
    route: Omit<PlannedRoute, "id" | "creatorId" | "createdAt">,
  ): Promise<number> => {
    if (!token) throw new Error("Inicia sesión para guardar una ruta.");
    const savedRoute = await apiRequest<ApiRoute>("/api/rutas", token, {
      method: "POST",
      body: {
        nombre: route.name,
        descripcion: route.description,
        ciudad: route.city || null,
        tipo_deporte: route.sport,
        distancia_metros: Math.round(route.distanceKm * 1000),
        desnivel_positivo_metros: route.elevationM,
        dificultad: route.difficulty,
        puntos_gps: route.points,
        publica: true,
      },
    });
    return savedRoute.id;
  }, [token]);

  const toggleSavedRoute = useCallback(async (routeId: number) => {
    if (!token) throw new Error("Inicia sesión para guardar rutas.");
    await apiRequest(`/api/rutas/${routeId}/guardar`, token, { method: "POST" });
    const saved = await apiRequest<number[]>("/api/rutas/mis-favoritas", token);
    setSavedRouteIds(saved);
  }, [token]);

  const refreshConversations = useCallback(async () => {
    if (!token) throw new Error("Inicia sesión para consultar tus conversaciones.");
    const rows = await apiRequest<ApiConversation[]>("/api/mensajes/", token);
    const result = rows.map(mapConversation);
    setConversations(result);
    return result;
  }, [token]);

  const loadMessages = useCallback(async (contactId: number) => {
    if (!token) throw new Error("Inicia sesión para leer mensajes.");
    const rows = await apiRequest<ApiMessage[]>(`/api/mensajes/${contactId}`, token);
    return rows.map((item) => ({
      id: item.id,
      senderId: item.remitente_id,
      recipientId: item.destinatario_id,
      text: item.contenido,
      createdAt: item.fecha_creacion,
      read: item.leido,
    }));
  }, [token]);

  const sendMessage = useCallback(async (contactId: number, text: string) => {
    if (!token) throw new Error("Inicia sesión para enviar mensajes.");
    const item = await apiRequest<ApiMessage>(`/api/mensajes/${contactId}`, token, {
      method: "POST",
      body: { contenido: text },
    });
    const message = {
      id: item.id,
      senderId: item.remitente_id,
      recipientId: item.destinatario_id,
      text: item.contenido,
      createdAt: item.fecha_creacion,
      read: item.leido,
    };
    await refreshConversations();
    return message;
  }, [refreshConversations, token]);

  const refreshNotifications = useCallback(async () => {
    if (!token) throw new Error("Inicia sesión para consultar las notificaciones.");
    const rows = await apiRequest<ApiNotification[]>("/api/notificaciones/", token);
    setNotifications(rows.map(mapNotification));
  }, [token]);

  const markNotificationRead = useCallback(async (notificationId: number) => {
    if (!token) throw new Error("Inicia sesión para actualizar las notificaciones.");
    const item = await apiRequest<ApiNotification>(`/api/notificaciones/${notificationId}/leer`, token, { method: "PATCH" });
    setNotifications((current) => current.map((notice) => notice.id === item.id ? mapNotification(item) : notice));
  }, [token]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!token) throw new Error("Inicia sesión para actualizar las notificaciones.");
    await apiRequest("/api/notificaciones/leer-todas", token, { method: "PATCH" });
    setNotifications((current) => current.map((notice) => ({ ...notice, read: true })));
  }, [token]);

  const requestApi = useCallback(<T,>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> => {
    if (!token) throw new Error("Inicia sesión para continuar.");
    return apiRequest<T>(path, token, options);
  }, [token]);

  const refreshPremiumStatus = useCallback(async (currentStatus?: { activo: boolean }) => {
    if (!token) {
      setPremiumActive(false);
      return false;
    }
    const status = currentStatus ?? await apiRequestWithRetry<{ activo: boolean }>(
      "/api/premium/estado",
      token,
      {},
      { attempts: 2, timeoutMs: 20000 },
    );
    setPremiumActive(status.activo);
    return status.activo;
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void refreshPremiumStatus().catch((premiumError: unknown) => {
        if (active) setError(`No se pudo verificar el estado Premium: ${errorMessage(premiumError)}`);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refreshPremiumStatus, token]);

  const reportError = useCallback((message: string) => setError(message), []);
  const clearError = useCallback(() => setError(""), []);
  const ownActivities = useMemo(
    () => activities.filter((activity) => activity.usuarioId === profile?.id),
    [activities, profile?.id],
  );

  const value = useMemo<AppState>(() => ({
    apiBaseUrl: getApiBaseUrl(),
    authReady,
    authenticated: Boolean(token && profile),
    loading,
    premiumActive,
    profile,
    athletes,
    activities,
    ownActivities,
    followedIds,
    followerIds,
    wallet,
    rewards,
    redemptions,
    equipment,
    plannedRoutes,
    savedRouteIds,
    conversations,
    notifications,
    ranking,
    error,
    signIn,
    signUp,
    signOut,
    refresh,
    refreshPremiumStatus,
    toggleFollow,
    saveActivity,
    saveProfile,
    saveProfilePhoto,
    redeem,
    addEquipment,
    removeEquipment,
    refreshRoutes,
    createPlannedRoute,
    toggleSavedRoute,
    refreshConversations,
    loadMessages,
    sendMessage,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    requestApi,
    reportError,
    clearError,
  }), [
    authReady, token, profile, loading, premiumActive, athletes, activities, ownActivities, followedIds,
    followerIds, wallet, rewards, redemptions, equipment, plannedRoutes, savedRouteIds, conversations, notifications,
    ranking, error, signIn, signUp, signOut,
    refresh, refreshPremiumStatus, toggleFollow, saveActivity, saveProfile, redeem, addEquipment, removeEquipment, reportError, clearError,
    saveProfilePhoto,
    refreshRoutes, createPlannedRoute, toggleSavedRoute,
    refreshConversations, loadMessages, sendMessage,
    refreshNotifications, markNotificationRead, markAllNotificationsRead,
    requestApi,
  ]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const value = useContext(AppStateContext);
  if (!value) throw new Error("useAppState debe usarse dentro de AppStateProvider.");
  return value;
}
