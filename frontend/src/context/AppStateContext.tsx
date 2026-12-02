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
  peso_kg?: number | null;
}

interface ApiAthlete {
  id: number;
  nombre: string;
  apellido: string;
  ciudad?: string | null;
  biografia?: string | null;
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
  toggleFollow: (athleteId: number) => Promise<void>;
  saveActivity: (activity: ActivityDraft) => Promise<{ warning?: string }>;
  saveProfile: (data: Partial<Pick<UserProfile, "nombre" | "apellido" | "ciudad" | "biografia">>) => Promise<void>;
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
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
    const [
      user,
      userRows,
      feedRows,
      walletRow,
      commerceRows,
      rankingRows,
      followingRows,
      followerRows,
      redemptionRows,
      equipmentRows,
      routeRows,
      savedRouteRows,
      conversationRows,
      notificationRows,
    ] = await Promise.all([
      apiRequest<ApiUser>("/api/usuarios/yo", activeToken),
      apiRequest<ApiAthlete[]>("/api/usuarios/", activeToken),
      apiRequest<ApiActivity[]>("/api/actividades/feed?limit=50", activeToken),
      apiRequest<ApiWallet>("/api/stravacoins/billetera", activeToken),
      apiRequest<ApiCommerce[]>("/api/stravacoins/catalogo-comercios", activeToken),
      apiRequest<{ usuario_id: number; nombre_atleta: string; km_semana: number; stravacoins_generados_semana: number }[]>(
        "/api/stravacoins/ranking-semanal",
        activeToken,
      ),
      apiRequest<number[]>("/api/social/seguimientos", activeToken),
      apiRequest<number[]>("/api/social/seguidores", activeToken),
      apiRequest<ApiVoucher[]>("/api/stravacoins/canjes", activeToken),
      apiRequest<ApiEquipment[]>("/api/equipamiento/", activeToken),
      apiRequest<ApiRoute[]>("/api/rutas?publica=true", activeToken),
      apiRequest<number[]>("/api/rutas/mis-favoritas", activeToken),
      apiRequest<ApiConversation[]>("/api/mensajes/", activeToken),
      apiRequest<ApiNotification[]>("/api/notificaciones/", activeToken),
    ]);

    const ownRows = await apiRequest<ApiActivity[]>(`/api/actividades/usuario/${user.id}`, activeToken);
    const uniqueRows = [...feedRows, ...ownRows].filter(
      (row, index, list) => list.findIndex((candidate) => candidate.id === row.id) === index,
    );

    setProfile({
      id: user.id,
      nombre: user.nombre,
      apellido: user.apellido,
      correo: user.correo,
      edad: user.edad,
      ciudad: user.ciudad || "",
      biografia: user.biografia || "",
    });
    setAthletes(
      userRows.map((row) => ({
        id: row.id,
        nombre: row.nombre,
        apellido: row.apellido,
        ciudad: row.ciudad || "",
        biografia: row.biografia || "",
        esSeguido: followingRows.includes(row.id),
      })),
    );
    setActivities(uniqueRows.map(mapActivity).sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha)));
    setFollowedIds(followingRows);
    setFollowerIds(followerRows);
    setWallet({
      saldo_disponible: walletRow.saldo_disponible,
      stravacoins_proximos_a_vencer_7_dias: walletRow.stravacoins_proximos_a_vencer_7_dias,
      puede_canjear_hoy: walletRow.puede_canjear_hoy,
    });
    setRewards(
      commerceRows.flatMap((commerce) =>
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
      ),
    );
    setRanking(
      rankingRows.map((item) => ({
        id: item.usuario_id,
        name: item.nombre_atleta,
        km: item.km_semana,
        coins: item.stravacoins_generados_semana,
      })),
    );
    setRedemptions(
      redemptionRows.map((item) => ({
        id: item.canje_id,
        comercio: item.comercio,
        recompensa: item.recompensa,
        costo: item.stravacoins_gastados,
        codigo: item.codigo_validacion_vivo,
        fecha: item.fecha_canje,
        expira: item.expira_validacion_en,
      })),
    );
    setEquipment(equipmentRows.map((item) => ({
      id: item.id,
      name: item.nombre,
      brand: item.marca,
      model: item.modelo,
      type: item.tipo,
      distanceKm: item.distancia_acumulada_km,
      maxDistanceKm: item.distancia_maxima_metros / 1000,
      isPrimary: item.es_principal,
      addedAt: item.fecha_creacion,
    })));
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
    setSavedRouteIds(savedRouteRows);
    setConversations(conversationRows.map(mapConversation));
    setNotifications(notificationRows.map(mapNotification));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedToken = window.localStorage.getItem("strava_access_token");
      if (savedToken) {
        setAuthReady(false);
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
          if (active) {
            setError("");
            setAuthReady(true);
          }
        })
        .catch((loadError: unknown) => {
          if (!active) return;
          if (loadError instanceof ApiError && loadError.status === 401) {
            window.localStorage.removeItem("strava_access_token");
            setToken(null);
            setProfile(null);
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
      setError("");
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
    const today = new Date().toISOString().slice(0, 10);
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
  }, [token]);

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
    toggleFollow,
    saveActivity,
    saveProfile,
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
    authReady, token, profile, loading, athletes, activities, ownActivities, followedIds,
    followerIds, wallet, rewards, redemptions, equipment, plannedRoutes, savedRouteIds, conversations, notifications,
    ranking, error, signIn, signUp, signOut,
    refresh, toggleFollow, saveActivity, saveProfile, redeem, addEquipment, removeEquipment, reportError, clearError,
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
