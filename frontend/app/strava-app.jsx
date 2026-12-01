"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Image from "next/image";
import {
  Home,
  Play,
  Pause,
  Square,
  ShoppingBag,
  User,
  Search,
  RefreshCw,
  Coins,
  ThumbsUp,
  MessageCircle,
  Share2,
  Clock,
  Footprints,
  Bike,
  Compass,
  X,
  Check,
  Copy,
  ExternalLink,
  Camera,
  UserPlus,
  UserCheck,
  ChevronRight,
  Trophy,
  Ticket,
  Sparkles,
  Edit3,
  LogIn,
  LogOut,
  Wifi,
  WifiOff,
  Send,
  Trash2,
  Tag,
  ShieldCheck,
  Navigation,
} from "lucide-react";

// ============================================================================
// CONFIGURACIÓN GENERAL Y CONSTANTES
// ============================================================================
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "https://strava-92n1.onrender.com").replace(/\/$/, "");
const AVATAR_COLORS = ["bg-[#FC4C02]", "bg-rose-600", "bg-blue-600", "bg-emerald-600", "bg-violet-600"];

function mapRoutePoints(points) {
  if (!Array.isArray(points) || points.length < 2) return [];
  const coordinates = points
    .map((point) => [Number(point.lat), Number(point.lon)])
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
  if (coordinates.length < 2) return [];

  const latitudes = coordinates.map(([lat]) => lat);
  const longitudes = coordinates.map(([, lon]) => lon);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLon = Math.min(...longitudes);
  const maxLon = Math.max(...longitudes);
  const latSpan = maxLat - minLat || 1;
  const lonSpan = maxLon - minLon || 1;

  return coordinates.map(([lat, lon]) => [
    10 + ((lon - minLon) / lonSpan) * 80,
    10 + ((maxLat - lat) / latSpan) * 80,
  ]);
}

function mapApiUser(user, index, currentUserId, followedIds, rankingById) {
  const rank = rankingById.get(user.id);
  return {
    id: user.id,
    nombre: [user.nombre, user.apellido].filter(Boolean).join(" "),
    apellido: user.apellido || "",
    handle: "",
    ciudad: user.ciudad || "",
    deporte: "",
    bio: user.biografia || "",
    avatarColor: AVATAR_COLORS[index % AVATAR_COLORS.length],
    seguidores: null,
    siguiendo: user.id === currentUserId ? followedIds.length : null,
    esSeguido: followedIds.includes(user.id),
    kmSemana: Number(rank?.km_semana || 0),
    coinsSemana: Number(rank?.stravacoins_generados_semana || 0),
    objetivoSemanalKm: 0,
  };
}

function mapApiActivity(item, athletes) {
  const athlete = athletes.find((entry) => entry.id === item.usuario_id);
  return {
    id: item.id,
    usuarioId: item.usuario_id,
    titulo: item.titulo,
    descripcion: item.descripcion || "",
    deporte: item.tipo_deporte,
    ciudad: athlete?.ciudad || "",
    distanciaKm: Number((item.distancia_metros / 1000).toFixed(2)),
    duracionSeg: item.duracion_segundos,
    fecha: item.fecha_creacion,
    ruta: mapRoutePoints(item.ruta_gps),
    foto: item.foto_url
      ? item.foto_url.startsWith("http")
        ? item.foto_url
        : `${API_BASE_URL}${item.foto_url}`
      : null,
    kudos: item.kudos_count || 0,
    kudoActivo: Boolean(item.kudo_activo),
    coinsGanados: null,
    comentariosCount: item.comentarios_count || 0,
    comentarios: [],
  };
}

function haversineMeters(first, second) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(second.lat - first.lat);
  const longitudeDelta = toRadians(second.lon - first.lon);
  const value =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(first.lat)) *
      Math.cos(toRadians(second.lat)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

const SPORT_META = {
  correr: { label: "Correr", icon: Footprints, color: "#FC4C02", coinsPerKm: 4 },
  ciclismo: { label: "Ciclismo", icon: Bike, color: "#2563EB", coinsPerKm: 2 },
  caminata: { label: "Caminata", icon: Compass, color: "#16A34A", coinsPerKm: 3 },
};

// Recorrido simulado por Bosques de Palermo / El Rosedal para probar en PC
const PALERMO_ROUTE_POINTS = [
  [18, 72], [24, 62], [32, 50], [42, 38], [54, 30], [66, 28],
  [76, 36], [82, 48], [78, 62], [68, 72], [54, 78], [38, 78], [24, 75],
];

const COSTANERA_ROUTE_POINTS = [
  [14, 80], [22, 70], [31, 60], [42, 48], [55, 36], [68, 25], [84, 18], [88, 28], [72, 44], [52, 62], [28, 78],
];

const PUERTO_MADERO_POINTS = [
  [25, 22], [45, 22], [65, 24], [74, 42], [72, 64], [56, 76], [34, 74], [24, 54], [25, 26],
];

const CORDOBA_PARQUE_POINTS = [
  [20, 68], [30, 52], [46, 44], [60, 32], [76, 38], [72, 58], [58, 70], [36, 74],
];

// Foto SVG liviana para el feed demo (sin depender de URLs externas)
const DEMO_PHOTO_ROSEDAL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff7e29"/>
        <stop offset="55%" stop-color="#ffc371"/>
        <stop offset="100%" stop-color="#fff4e6"/>
      </linearGradient>
      <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.8"/>
        <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.9"/>
      </linearGradient>
    </defs>
    <rect width="800" height="400" fill="url(#sky)"/>
    <circle cx="650" cy="96" r="44" fill="#fffbeb" opacity="0.92"/>
    <path d="M0 230 Q200 180 420 225 T800 215 L800 400 L0 400 Z" fill="#15803d"/>
    <path d="M0 260 Q260 225 520 255 T800 245 L800 400 L0 400 Z" fill="#166534"/>
    <ellipse cx="420" cy="330" rx="340" ry="50" fill="url(#water)"/>
    <path d="M70 390 Q280 325 480 340 T780 385" stroke="#FC4C02" stroke-width="7" fill="none" stroke-dasharray="12 6"/>
    <rect x="24" y="24" rx="12" width="275" height="42" fill="rgba(15,23,42,0.72)"/>
    <text x="42" y="51" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#ffffff">Amanecer en Bosques de Palermo</text>
  </svg>
`);

// ============================================================================
// UTILIDADES: FORMATO, CÓDIGOS Y PORTAPAPELES ROBUSTO
// ============================================================================
function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatPace(distanceKm, durationSeconds, sport = "correr") {
  if (!distanceKm || distanceKm <= 0.05 || !durationSeconds) return "--";
  if (sport === "ciclismo") {
    const kmh = distanceKm / (durationSeconds / 3600);
    return `${kmh.toFixed(1)} km/h`;
  }
  const paceMin = durationSeconds / 60 / distanceKm;
  const mins = Math.floor(paceMin);
  const secs = Math.round((paceMin - mins) * 60);
  return `${mins}:${String(secs === 60 ? 0 : secs).padStart(2, "0")} /km`;
}

function formatRelativeTime(isoDate) {
  if (!isoDate) return "Reciente";
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Ahora mismo";
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Hace ${diffH} h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD === 1) return "Ayer";
    return `Hace ${diffD} días`;
  } catch {
    return "Hoy";
  }
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function generateVoucherCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = (len) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `SC-${part(4)}-${part(4)}`;
}

/**
 * Copia texto al portapapeles de forma confiable en HTTPS, HTTP e iframes.
 * Devuelve true solo si la copia realmente funcionó.
 */
async function copyToClipboard(text) {
  if (typeof window === "undefined" || !text) return false;

  // 1. Intentar API moderna navigator.clipboard
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Continuar al fallback con textarea temporal
    }
  }

  // 2. Fallback robusto con textarea temporal + document.execCommand('copy')
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return Boolean(copied);
  } catch {
    return false;
  }
}

// ============================================================================
// DATOS INICIALES: ATLETAS, ACTIVIDADES Y CATÁLOGO STRAVACOINS
// ============================================================================
const REWARDS_CATALOG = [
  {
    id: "adidas-20",
    brand: "Adidas",
    category: "Marcas Deportivas",
    title: "20% OFF en zapatillas de running",
    description: "Válido en tienda online y locales oficiales en líneas Ultraboost, Adizero y Supernova.",
    cost: 120,
    badge: "Top Running",
    accent: "bg-slate-900 text-white",
  },
  {
    id: "nike-15",
    brand: "Nike",
    category: "Marcas Deportivas",
    title: "15% OFF en indumentaria deportiva",
    description: "Aplicable en remeras Dri-FIT, shorts, calzas y camperas rompeviento.",
    cost: 100,
    badge: "Popular",
    accent: "bg-zinc-900 text-white",
  },
  {
    id: "puma-25",
    brand: "Puma",
    category: "Marcas Deportivas",
    title: "25% OFF en accesorios y training",
    description: "Mochilas, gorras, medias técnicas y equipamiento de entrenamiento.",
    cost: 90,
    badge: "25% OFF",
    accent: "bg-red-600 text-white",
  },
  {
    id: "fila-20",
    brand: "Fila",
    category: "Marcas Deportivas",
    title: "20% OFF en línea urbana y running",
    description: "Descuento acumulable con cuotas sin interés en zapatillas Float y Racer.",
    cost: 85,
    badge: "Running",
    accent: "bg-blue-900 text-white",
  },
  {
    id: "decathlon-15k",
    brand: "Decathlon",
    category: "Marcas Deportivas",
    title: "Voucher $15.000 en equipamiento",
    description: "Usalo en bicicletas, hidratación, trekking, natación o accesorios deportivos.",
    cost: 150,
    badge: "Voucher",
    accent: "bg-sky-600 text-white",
  },
  {
    id: "axe-2x1",
    brand: "Axe",
    category: "Gimnasios & Cuidado",
    title: "2x1 en desodorantes Axe Sport / Black",
    description: "Llevá dos aerosoles o roll-on al precio de uno en farmacias y supermercados adheridos.",
    cost: 35,
    badge: "2x1",
    accent: "bg-neutral-900 text-amber-400",
  },
  {
    id: "forus-50",
    brand: "Forus Gimnasios",
    category: "Gimnasios & Cuidado",
    title: "50% OFF en suscripción mensual",
    description: "Acceso completo a sala de musculación, pileta climatizada y clases grupales.",
    cost: 140,
    badge: "50% OFF",
    accent: "bg-emerald-700 text-white",
  },
  {
    id: "sportclub-7d",
    brand: "SportClub / Megatlon",
    category: "Gimnasios & Cuidado",
    title: "Pase libre 7 días",
    description: "Entrená una semana entera en cualquier sede adherida con acceso full.",
    cost: 80,
    badge: "7 Días",
    accent: "bg-orange-600 text-white",
  },
  {
    id: "ecobici-extra",
    brand: "Bicis de la Ciudad (Ecobici)",
    category: "Movilidad & Peajes",
    title: "Pase Premium / viajes extendidos extra",
    description: "Sumá tiempo extendido en tus viajes diarios y fines de semana sin recargo.",
    cost: 45,
    badge: "Movilidad",
    accent: "bg-amber-500 text-slate-950",
  },
  {
    id: "telepase-25",
    brand: "TelePASE / Peajes",
    category: "Movilidad & Peajes",
    title: "25% OFF en peajes urbanos",
    description: "Reintegro directo en tus próximos 10 pasos por autopistas urbanas adheridas.",
    cost: 60,
    badge: "Peajes",
    accent: "bg-indigo-700 text-white",
  },
  {
    id: "powerade-2x1",
    brand: "Powerade",
    category: "Bebidas & Proteínas",
    title: "2x1 en botellas 500ml",
    description: "Elegí Mountain Blast, Frutas Tropicales o Manzana en kioscos y estaciones adheridas.",
    cost: 25,
    badge: "Hidratación",
    accent: "bg-cyan-600 text-white",
  },
  {
    id: "aquarius-30",
    brand: "Aquarius",
    category: "Bebidas & Proteínas",
    title: "30% OFF en pack x6 botellas",
    description: "Descuento en packs sabor Pomelo, Pera, Manzana o Naranja.",
    cost: 30,
    badge: "30% OFF",
    accent: "bg-teal-600 text-white",
  },
  {
    id: "energizantes-2x1",
    brand: "Monster / Red Bull",
    category: "Bebidas & Proteínas",
    title: "2x1 en bebidas energéticas",
    description: "Válido en latas clásicas y versiones Zero Sugar para antes de entrenar.",
    cost: 35,
    badge: "Energía",
    accent: "bg-lime-600 text-slate-950",
  },
  {
    id: "proteinas-20",
    brand: "Tienda de Proteínas (ENA / Whey)",
    category: "Bebidas & Proteínas",
    title: "20% OFF en proteínas y barritas",
    description: "Aplicable en Whey Protein, creatina micronizada, geles y cajas de barritas.",
    cost: 110,
    badge: "Nutrición",
    accent: "bg-purple-700 text-white",
  },
];

function createInitialDemoData() {
  const now = Date.now();
  const athletes = [
    {
      id: 1,
      nombre: "Matías Gómez",
      handle: "@matias.run",
      ciudad: "Buenos Aires",
      deporte: "correr",
      bio: "Corredor de Bosques de Palermo y fan del ciclismo los domingos. Sumando km y StravaCoins.",
      avatarColor: "bg-[#FC4C02]",
      seguidores: 128,
      siguiendo: 3,
      esSeguido: false,
      kmSemana: 34.5,
      coinsSemana: 138,
      objetivoSemanalKm: 50,
    },
    {
      id: 2,
      nombre: "Sofía Martínez",
      handle: "@sofimartinez",
      ciudad: "Buenos Aires",
      deporte: "ciclismo",
      bio: "Ciclista de ruta en Costanera Norte y fondista amateur. Café post-rodada obligatorio.",
      avatarColor: "bg-rose-600",
      seguidores: 342,
      siguiendo: 112,
      esSeguido: true,
      kmSemana: 58.2,
      coinsSemana: 164,
    },
    {
      id: 3,
      nombre: "Lucas Pereyra",
      handle: "@lucaspereyra",
      ciudad: "Córdoba",
      deporte: "correr",
      bio: "Trail y calle por Parque Sarmiento y las sierras. Preparando los 21K de Córdoba.",
      avatarColor: "bg-blue-600",
      seguidores: 215,
      siguiendo: 94,
      esSeguido: true,
      kmSemana: 42.6,
      coinsSemana: 152,
    },
    {
      id: 4,
      nombre: "Camila Gómez",
      handle: "@camigomez.fit",
      ciudad: "Buenos Aires",
      deporte: "caminata",
      bio: "Caminatas rápidas por Puerto Madero y entrenamiento funcional. ¡Cada paso suma!",
      avatarColor: "bg-emerald-600",
      seguidores: 189,
      siguiendo: 140,
      esSeguido: true,
      kmSemana: 27.4,
      coinsSemana: 96,
    },
    {
      id: 5,
      nombre: "Martín Ruiz",
      handle: "@martinruiz.bike",
      ciudad: "Córdoba",
      deporte: "ciclismo",
      bio: "MTB y ruta los findes. Buscando bajar tiempos en cada segmento.",
      avatarColor: "bg-violet-600",
      seguidores: 164,
      siguiendo: 88,
      esSeguido: false,
      kmSemana: 49.0,
      coinsSemana: 122,
    },
  ];

  const activities = [
    {
      id: 101,
      usuarioId: 1,
      titulo: "Fondo matutino en El Rosedal",
      descripcion: "Clima impecable en Palermo, ritmo parejo y piernas livianas. ¡Sumando StravaCoins!",
      deporte: "correr",
      ciudad: "Buenos Aires",
      distanciaKm: 8.45,
      duracionSeg: 2560,
      fecha: new Date(now - 95 * 60 * 1000).toISOString(),
      ruta: PALERMO_ROUTE_POINTS,
      foto: DEMO_PHOTO_ROSEDAL,
      kudos: 18,
      kudoActivo: true,
      coinsGanados: 34,
      comentarios: [
        {
          id: 501,
          usuarioId: 2,
          texto: "¡Tremendo ritmo Mati! Mañana salimos temprano a rodar.",
          fecha: new Date(now - 65 * 60 * 1000).toISOString(),
        },
        {
          id: 502,
          usuarioId: 3,
          texto: "Qué fotaza del Rosedal, crack total 🔥",
          fecha: new Date(now - 35 * 60 * 1000).toISOString(),
        },
      ],
    },
    {
      id: 102,
      usuarioId: 2,
      titulo: "Rodada rápida por Costanera Norte",
      descripcion: "Viento a favor hasta Ciudad Universitaria y vuelta en pelotón.",
      deporte: "ciclismo",
      ciudad: "Buenos Aires",
      distanciaKm: 26.4,
      duracionSeg: 3180,
      fecha: new Date(now - 5 * 3600 * 1000).toISOString(),
      ruta: COSTANERA_ROUTE_POINTS,
      foto: null,
      kudos: 27,
      kudoActivo: false,
      coinsGanados: 52,
      comentarios: [
        {
          id: 503,
          usuarioId: 1,
          texto: "¡Volando por Costanera Sofi!",
          fecha: new Date(now - 3 * 3600 * 1000).toISOString(),
        },
      ],
    },
    {
      id: 103,
      usuarioId: 3,
      titulo: "Pasadas fuertes en Parque Sarmiento",
      descripcion: "Bloque de 6x1000m con recuperación activa. Se sintió el calor cordobés.",
      deporte: "correr",
      ciudad: "Córdoba",
      distanciaKm: 11.2,
      duracionSeg: 3120,
      fecha: new Date(now - 14 * 3600 * 1000).toISOString(),
      ruta: CORDOBA_PARQUE_POINTS,
      foto: null,
      kudos: 21,
      kudoActivo: false,
      coinsGanados: 45,
      comentarios: [],
    },
    {
      id: 104,
      usuarioId: 4,
      titulo: "Caminata activa por Puerto Madero",
      descripcion: "Puente de la Mujer + Reserva Ecológica al atardecer para despejar la cabeza.",
      deporte: "caminata",
      ciudad: "Buenos Aires",
      distanciaKm: 6.3,
      duracionSeg: 3720,
      fecha: new Date(now - 26 * 3600 * 1000).toISOString(),
      ruta: PUERTO_MADERO_POINTS,
      foto: null,
      kudos: 15,
      kudoActivo: true,
      coinsGanados: 19,
      comentarios: [],
    },
    {
      id: 105,
      usuarioId: 5,
      titulo: "Subida al Observatorio en bici",
      descripcion: "Entrenamiento de fuerza en subida, excelente cadencia.",
      deporte: "ciclismo",
      ciudad: "Córdoba",
      distanciaKm: 31.8,
      duracionSeg: 4260,
      fecha: new Date(now - 42 * 3600 * 1000).toISOString(),
      ruta: CORDOBA_PARQUE_POINTS,
      foto: null,
      kudos: 19,
      kudoActivo: false,
      coinsGanados: 64,
      comentarios: [],
    },
    {
      id: 106,
      usuarioId: 1,
      titulo: "Trote regenerativo por Figueroa Alcorta",
      descripcion: "Suave para aflojar piernas después del fondo del finde.",
      deporte: "correr",
      ciudad: "Buenos Aires",
      distanciaKm: 5.4,
      duracionSeg: 1740,
      fecha: new Date(now - 52 * 3600 * 1000).toISOString(),
      ruta: PALERMO_ROUTE_POINTS.slice(0, 9),
      foto: null,
      kudos: 12,
      kudoActivo: false,
      coinsGanados: 22,
      comentarios: [],
    },
  ];

  return { athletes, activities };
}

// ============================================================================
// COMPONENTE: MAPA DE RUTA SVG INTERACTIVO (SIEMPRE NÍTIDO, SIN TILES ROTOS)
// ============================================================================
function RouteMapSVG({ points = PALERMO_ROUTE_POINTS, sport = "correr", heightClass = "h-40", live = false }) {
  const safePoints = Array.isArray(points) ? points : [];
  const strokeColor = SPORT_META[sport]?.color || "#FC4C02";
  const pathData = safePoints
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");
  const start = safePoints[0];
  const end = safePoints[safePoints.length - 1];

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-[#EEF2F6] border border-slate-200/80`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        {/* Fondo de parques y agua */}
        <rect width="100" height="100" fill="#F1F5F9" />
        <path d="M 0 18 Q 28 8 54 22 T 100 16 L 100 0 L 0 0 Z" fill="#DBEAFE" opacity="0.7" />
        <ellipse cx="48" cy="54" rx="28" ry="20" fill="#DCFCE7" opacity="0.8" />
        <ellipse cx="78" cy="76" rx="18" ry="12" fill="#DCFCE7" opacity="0.6" />

        {/* Grilla estilizada de calles */}
        <g stroke="#CBD5E1" strokeWidth="0.6" opacity="0.75">
          <line x1="0" y1="25" x2="100" y2="25" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="75" x2="100" y2="75" />
          <line x1="25" y1="0" x2="25" y2="100" />
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="75" y1="0" x2="75" y2="100" />
          <path d="M 0 88 L 95 10" stroke="#CBD5E1" strokeWidth="1" />
        </g>

        {/* Sombra de la ruta */}
        {safePoints.length >= 2 && (
          <path
            d={pathData}
            fill="none"
            stroke="rgba(15,23,42,0.14)"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Polilínea principal */}
        {safePoints.length >= 2 && (
          <path
            d={pathData}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Punto de inicio (verde) */}
        {start && <circle cx={start[0]} cy={start[1]} r="2.7" fill="#16A34A" stroke="#ffffff" strokeWidth="1.2" />}

        {/* Punto actual / final */}
        {live && end && (
          <circle cx={end[0]} cy={end[1]} r="5.5" fill={strokeColor} opacity="0.25" />
        )}
        {end && (
          <circle
            cx={end[0]}
            cy={end[1]}
            r="2.9"
            fill={live ? strokeColor : "#0F172A"}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        )}
      </svg>

      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-sm text-[10px] font-bold text-slate-600 shadow-sm flex items-center gap-1">
        <Navigation className="w-2.5 h-2.5 text-[#FC4C02]" />
        {safePoints.length >= 2 ? "Recorrido de actividad" : "Sin trazado GPS"}
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL: StravaCoinsApp
// ============================================================================
export default function StravaCoinsApp() {
  // --- Datos iniciales ---
  const initialData = useMemo(() => createInitialDemoData(), []);
  const [athletes, setAthletes] = useState(initialData.athletes);
  const [activities, setActivities] = useState(initialData.activities);
  const [currentUserId, setCurrentUserId] = useState(1);
  const [coinsBalance, setCoinsBalance] = useState(420);
  const [myVouchers, setMyVouchers] = useState([]);
  const [rewards, setRewards] = useState(REWARDS_CATALOG);
  const [rankingUserIds, setRankingUserIds] = useState([]);
  const [followerIds, setFollowerIds] = useState([]);

  // --- Conexión Backend FastAPI ---
  const [backendOnline, setBackendOnline] = useState(false);
  const [authToken, setAuthToken] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const localEntityIdRef = useRef(0);
  const syncGenerationRef = useRef(0);
  const apiRequest = useCallback(
    async (path, options = {}) => {
      const headers = new Headers(options.headers || {});
      if (authToken) headers.set("Authorization", `Bearer ${authToken}`);
      const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
      let body = options.body;
      if (body && typeof body === "object" && !isFormData && !(body instanceof URLSearchParams)) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(body);
      }

      const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
        body,
      });
      let data = null;
      if (response.status !== 204) {
        const responseText = await response.text();
        if (responseText) {
          try {
            data = JSON.parse(responseText);
          } catch {
            if (response.ok) throw new Error("El servidor devolvió una respuesta inválida.");
            data = { detail: responseText };
          }
        }
      }
      if (!response.ok) {
        const detail = data?.detail;
        const error = new Error(
          typeof detail === "string"
            ? detail
            : detail
              ? JSON.stringify(detail)
              : `Error HTTP ${response.status}`
        );
        error.status = response.status;
        throw error;
      }
      return data;
    },
    [authToken]
  );

  // --- Navegación principal (4 pestañas: inicio, grabar, tienda, tu) ---
  const [activeTab, setActiveTab] = useState("inicio");
  const [storeSubTab, setStoreSubTab] = useState("beneficios"); // beneficios | canjes | ranking
  const [feedSportFilter, setFeedSportFilter] = useState("todos");

  // --- Notificaciones Toast ---
  const [toast, setToast] = useState(null);
  const toastIdRef = useRef(0);
  const showToast = useCallback((message, type = "info") => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // --- Modales y Drawers ---
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState("login"); // login | registro
  const [authForm, setAuthForm] = useState({
    nombre: "",
    apellido: "",
    correo: "",
    contrasena: "",
    edad: "",
    ciudad: "",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Buscador real "Explorar atletas"
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchChip, setSearchChip] = useState("Todos");
  const searchInputRef = useRef(null);

  // Perfil de otro atleta
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);

  // Comentarios
  const [commentActivityId, setCommentActivityId] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentError, setCommentError] = useState("");

  // Compartir + Copiar enlace
  const [shareActivity, setShareActivity] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const shareInputRef = useRef(null);

  // Modales de la pestaña "Tú"
  const [showMyActivitiesModal, setShowMyActivitiesModal] = useState(false);
  const [showKmSummaryModal, setShowKmSummaryModal] = useState(false);
  const [showFollowModal, setShowFollowModal] = useState(null); // "seguidores" | "siguiendo" | null
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editProfileForm, setEditProfileForm] = useState({
    nombre: "",
    ciudad: "",
    bio: "",
    objetivoSemanalKm: 50,
  });

  // Tienda de StravaCoins
  const [storeSearch, setStoreSearch] = useState("");
  const [storeCategory, setStoreCategory] = useState("Todos");
  const [activeVoucherModal, setActiveVoucherModal] = useState(null);
  const [voucherSecondsLeft, setVoucherSecondsLeft] = useState(0);

  // Grabador GPS ("Grabar")
  const [recSport, setRecSport] = useState("correr");
  const [recStatus, setRecStatus] = useState("idle"); // idle | recording | paused
  const [recSeconds, setRecSeconds] = useState(0);
  const [recDistanceKm, setRecDistanceKm] = useState(0);
  const [recRoutePoints, setRecRoutePoints] = useState([PALERMO_ROUTE_POINTS[0]]);
  const [recGpsPoints, setRecGpsPoints] = useState([]);
  const recGpsPointsRef = useRef([]);
  const [simPalermo, setSimPalermo] = useState(true);
  const simStepRef = useRef(0);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishForm, setPublishForm] = useState({
    titulo: "",
    descripcion: "",
    foto: null,
    fotoFile: null,
  });

  // --- Usuario actual ---
  const currentUser = useMemo(
    () =>
      athletes.find((a) => a.id === currentUserId) ||
      athletes[0] || {
        id: currentUserId,
        nombre: authToken ? "Perfil no disponible" : "Atleta",
        apellido: "",
        handle: "",
        ciudad: "",
        deporte: "",
        bio: "",
        avatarColor: AVATAR_COLORS[0],
        seguidores: null,
        siguiendo: null,
        esSeguido: false,
        kmSemana: 0,
        coinsSemana: 0,
        objetivoSemanalKm: null,
      },
    [athletes, authToken, currentUserId]
  );

  const prepareAuthenticatedView = useCallback(() => {
    setBackendOnline(false);
    setCurrentUserId(-1);
    setAthletes([]);
    setActivities([]);
    setCoinsBalance(0);
    setMyVouchers([]);
    setRewards([]);
    setRankingUserIds([]);
    setFollowerIds([]);
  }, []);

  // ==========================================================================
  // CONEXIÓN Y SINCRONIZACIÓN CON BACKEND FASTAPI
  // ==========================================================================
  const checkAndSyncBackend = useCallback(
    async (manual = false) => {
      if (!authToken) {
        if (manual) showToast("Iniciá sesión para sincronizar los datos reales.", "error");
        return;
      }
      if (manual) setRefreshing(true);
      const requestGeneration = ++syncGenerationRef.current;
      try {
        const [
          profile,
          users,
          feed,
          wallet,
          catalog,
          ranking,
          followedIds,
          profileFollowerIds,
          canjes,
        ] =
          await Promise.all([
            apiRequest("/api/usuarios/yo"),
            apiRequest("/api/usuarios/"),
            apiRequest("/api/actividades/feed?limit=20"),
            apiRequest("/api/stravacoins/billetera"),
            apiRequest("/api/stravacoins/catalogo-comercios"),
            apiRequest("/api/stravacoins/ranking-semanal"),
            apiRequest("/api/social/seguimientos"),
            apiRequest("/api/social/seguidores"),
            apiRequest("/api/stravacoins/canjes"),
          ]);
        const ownActivities = await apiRequest(`/api/actividades/usuario/${profile.id}`);
        if (requestGeneration !== syncGenerationRef.current) return;

        const rankingById = new Map(ranking.map((entry) => [entry.usuario_id, entry]));
        const userRows = users.some((user) => user.id === profile.id)
          ? users
          : [...users, profile];
        const mappedAthletes = userRows.map((user, index) =>
          mapApiUser(user, index, profile.id, followedIds, rankingById)
        );
        ranking.forEach((entry) => {
          if (!mappedAthletes.some((athlete) => athlete.id === entry.usuario_id)) {
            mappedAthletes.push({
              id: entry.usuario_id,
              nombre: entry.nombre_atleta,
              apellido: "",
              handle: "",
              ciudad: entry.ciudad || "",
              deporte: "",
              bio: "",
              avatarColor: AVATAR_COLORS[mappedAthletes.length % AVATAR_COLORS.length],
              seguidores: 0,
              siguiendo: 0,
              esSeguido: followedIds.includes(entry.usuario_id),
              kmSemana: Number(entry.km_semana || 0),
              coinsSemana: Number(entry.stravacoins_generados_semana || 0),
              objetivoSemanalKm: 0,
            });
          }
        });
        setCurrentUserId(profile.id);
        const currentAthlete = mappedAthletes.find((athlete) => athlete.id === profile.id);
        if (currentAthlete) currentAthlete.seguidores = profileFollowerIds.length;
        setAthletes(mappedAthletes);
        setRankingUserIds(ranking.map((entry) => entry.usuario_id));
        setFollowerIds(profileFollowerIds);

        const mappedActivities = [...feed, ...ownActivities]
          .filter((activity, index, items) => items.findIndex((item) => item.id === activity.id) === index)
          .map((item) => mapApiActivity(item, mappedAthletes))
          .sort((first, second) => new Date(second.fecha) - new Date(first.fecha));
        setActivities(mappedActivities);
        setCoinsBalance(wallet.saldo_disponible);
        setMyVouchers(
          canjes.map((voucher) => ({
            id: voucher.canje_id,
            brand: voucher.comercio,
            title: voucher.recompensa,
            cost: voucher.stravacoins_gastados,
            code: voucher.codigo_validacion_vivo,
            createdAt: voucher.fecha_canje,
            expiresAt: voucher.expira_validacion_en,
          }))
        );
        setRewards(
          catalog.flatMap((commerce) =>
            commerce.recompensas.map((reward) => ({
              id: reward.id,
              comercioId: commerce.id,
              brand: commerce.nombre,
              title: reward.titulo,
              description: reward.descripcion || "",
              category: commerce.rubro,
              badge: commerce.es_patrocinador ? "Patrocinador" : commerce.rubro,
              cost: reward.costo_stravacoins,
              accent: AVATAR_COLORS[commerce.id % AVATAR_COLORS.length],
            }))
          )
        );
        setBackendOnline(true);
        if (manual) showToast("Datos actualizados desde el servidor.", "success");
      } catch (error) {
        if (requestGeneration !== syncGenerationRef.current) return;
        setBackendOnline(false);
        if (error.status === 401) {
          syncGenerationRef.current += 1;
          window.localStorage.removeItem("strava_access_token");
          prepareAuthenticatedView();
          setAuthToken("");
          setShowAuthModal(true);
          showToast("Tu sesión venció. Iniciá sesión nuevamente.", "error");
          return;
        }
        showToast(
          `No se pudieron sincronizar los datos: ${error.message}`,
          "error"
        );
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [apiRequest, authToken, prepareAuthenticatedView, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedToken = window.localStorage.getItem("strava_access_token");
      if (savedToken) {
        prepareAuthenticatedView();
        setAuthToken(savedToken);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [prepareAuthenticatedView]);

  useEffect(() => {
    if (!authToken) return;
    const timer = setTimeout(() => checkAndSyncBackend(false), 0);
    return () => clearTimeout(timer);
  }, [authToken, checkAndSyncBackend]);

  // Auto-focus en el input de búsqueda cuando se abre "Explorar atletas"
  useEffect(() => {
    if (showSearchModal) {
      const t = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(t);
    }
  }, [showSearchModal]);

  // Cuenta regresiva real de 5 minutos para el ticket de canje
  useEffect(() => {
    if (!activeVoucherModal || voucherSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setVoucherSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [activeVoucherModal, voucherSecondsLeft]);

  // ==========================================================================
  // AUTENTICACIÓN (LOGIN OAuth2 + REGISTRO)
  // ==========================================================================
  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      if (authMode === "registro") {
        await apiRequest("/api/autenticacion/registro", {
          method: "POST",
          body: {
            nombre: authForm.nombre.trim(),
            apellido: authForm.apellido.trim(),
            correo: authForm.correo.trim(),
            contrasena: authForm.contrasena,
            edad: Number(authForm.edad),
            ciudad: authForm.ciudad.trim() || null,
          },
        });
      }

      const params = new URLSearchParams();
      params.set("username", authForm.correo.trim());
      params.set("password", authForm.contrasena);

      const data = await apiRequest("/api/autenticacion/iniciar-sesion", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params,
      });
      window.localStorage.setItem("strava_access_token", data.access_token);
      prepareAuthenticatedView();
      setAuthToken(data.access_token);
      setShowAuthModal(false);
      showToast("Sesión iniciada; cargando tus datos reales.", "success");
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    syncGenerationRef.current += 1;
    window.localStorage.removeItem("strava_access_token");
    setAuthToken("");
    setBackendOnline(false);
    setCurrentUserId(1);
    setAthletes(initialData.athletes);
    setActivities(initialData.activities);
    setCoinsBalance(420);
    setMyVouchers([]);
    setRewards(REWARDS_CATALOG);
    setRankingUserIds([]);
    setFollowerIds([]);
    setAuthError("");
    showToast("Sesión cerrada. Estás viendo el modo de demostración.");
  }

  // ==========================================================================
  // INTERACCIONES SOCIALES: KUDOS, COMENTARIOS, SEGUIR, COMPARTIR
  // ==========================================================================
  function canUseCurrentMode() {
    if (authToken && !backendOnline) {
      showToast("El servidor no está sincronizado; vuelve a intentarlo.", "error");
      return false;
    }
    return true;
  }

  async function handleToggleKudo(activityId) {
    if (!canUseCurrentMode()) return;
    const activity = activities.find((item) => item.id === activityId);
    if (!activity) return;
    if (backendOnline) {
      try {
        const result = await apiRequest(`/api/social/actividades/${activityId}/kudo`, {
          method: "POST",
        });
        setActivities((prev) =>
          prev.map((item) =>
            item.id === activityId
              ? {
                  ...item,
                  kudoActivo: result.kudo_activo,
                  kudos: Math.max(0, item.kudos + (result.kudo_activo ? 1 : -1)),
                }
              : item
          )
        );
      } catch (error) {
        showToast(`No se pudo actualizar el kudo: ${error.message}`, "error");
      }
      return;
    }

    setActivities((prev) =>
      prev.map((item) =>
        item.id === activityId
          ? {
              ...item,
              kudoActivo: !item.kudoActivo,
              kudos: Math.max(0, item.kudos + (item.kudoActivo ? -1 : 1)),
            }
          : item
      )
    );
  }

  async function handleAddComment(e) {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text || !commentActivityId || !canUseCurrentMode()) return;

    if (backendOnline) {
      try {
        const saved = await apiRequest(
          `/api/social/actividades/${commentActivityId}/comentarios`,
          { method: "POST", body: { contenido: text } }
        );
        const newComment = {
          id: saved.id,
          usuarioId: saved.usuario_id,
          texto: saved.contenido,
          fecha: saved.fecha_creacion,
          nombreUsuario: saved.nombre_usuario,
        };
        setActivities((prev) =>
          prev.map((item) =>
            item.id === commentActivityId
              ? {
                  ...item,
                  comentarios: [...item.comentarios, newComment],
                  comentariosCount: item.comentariosCount + 1,
                }
              : item
          )
        );
        setCommentDraft("");
        showToast("Comentario publicado.", "success");
      } catch (error) {
        showToast(`No se pudo publicar el comentario: ${error.message}`, "error");
      }
      return;
    }

    const newComment = {
      id: ++toastIdRef.current,
      usuarioId: currentUser.id,
      texto: text,
      fecha: new Date().toISOString(),
    };
    setActivities((prev) =>
      prev.map((act) =>
        act.id === commentActivityId
          ? {
              ...act,
              comentarios: [...act.comentarios, newComment],
              comentariosCount: (act.comentariosCount ?? act.comentarios.length) + 1,
            }
          : act
      )
    );
    setCommentDraft("");
    showToast("Comentario publicado", "success");
  }

  async function handleToggleFollow(athleteId) {
    if (athleteId === currentUser.id || !canUseCurrentMode()) return;
    let nowFollowing = false;

    if (backendOnline) {
      try {
        const result = await apiRequest(`/api/social/seguir/${athleteId}`, {
          method: "POST",
        });
        nowFollowing = result.siguiendo;
        setAthletes((prev) =>
          prev.map((ath) => {
            if (ath.id === athleteId) return { ...ath, esSeguido: nowFollowing };
            if (ath.id === currentUser.id) {
              return {
                ...ath,
                siguiendo: Math.max(0, ath.siguiendo + (nowFollowing ? 1 : -1)),
              };
            }
            return ath;
          })
        );
      } catch (error) {
        showToast(`No se pudo actualizar el seguimiento: ${error.message}`, "error");
        return;
      }
    } else {
      const target = athletes.find((ath) => ath.id === athleteId);
      nowFollowing = !target?.esSeguido;
      setAthletes((prev) =>
        prev.map((ath) => {
          if (ath.id === athleteId) {
            return {
              ...ath,
              esSeguido: nowFollowing,
              seguidores:
                ath.seguidores == null
                  ? null
                  : Math.max(0, ath.seguidores + (nowFollowing ? 1 : -1)),
            };
          }
          if (ath.id === currentUser.id) {
            return {
              ...ath,
              siguiendo: Math.max(0, ath.siguiendo + (nowFollowing ? 1 : -1)),
            };
          }
          return ath;
        })
      );
    }

    const target = athletes.find((a) => a.id === athleteId);
    showToast(
      nowFollowing
        ? `Ahora seguís a ${target?.nombre || "este atleta"}`
        : `Dejaste de seguir a ${target?.nombre || "este atleta"}`
    );
  }

  async function handleDeleteActivity(activityId) {
    if (!canUseCurrentMode()) return;
    if (backendOnline) {
      try {
        await apiRequest(`/api/actividades/${activityId}`, { method: "DELETE" });
      } catch (error) {
        showToast(`No se pudo eliminar la actividad: ${error.message}`, "error");
        return;
      }
    }
    setActivities((prev) => prev.filter((activity) => activity.id !== activityId));
    showToast("Actividad eliminada.", "success");
  }

  async function openComments(activityId) {
    setCommentActivityId(activityId);
    setCommentError("");
    if (!backendOnline) return;
    setCommentLoading(true);
    try {
      const comments = await apiRequest(
        `/api/social/actividades/${activityId}/comentarios`
      );
      setActivities((prev) =>
        prev.map((activity) =>
          activity.id === activityId
            ? {
                ...activity,
                comentarios: comments.map((comment) => ({
                  id: comment.id,
                  usuarioId: comment.usuario_id,
                  texto: comment.contenido,
                  fecha: comment.fecha_creacion,
                  nombreUsuario: comment.nombre_usuario,
                })),
                comentariosCount: comments.length,
              }
            : activity
        )
      );
    } catch (error) {
      setCommentError(`No se pudieron cargar los comentarios: ${error.message}`);
    } finally {
      setCommentLoading(false);
    }
  }

  // Abrir perfil de cualquier atleta
  function openAthleteProfile(athleteId) {
    if (athleteId === currentUser.id) {
      setSelectedAthleteId(null);
      setShowSearchModal(false);
      setCommentActivityId(null);
      setShowFollowModal(null);
      setActiveTab("tu");
      return;
    }
    setShowSearchModal(false);
    setCommentActivityId(null);
    setShowFollowModal(null);
    setSelectedAthleteId(athleteId);
  }

  // Compartir actividad y copiado real al portapapeles
  function openShareSheet(activity) {
    setCopySuccess(false);
    setShareActivity(activity);
  }

  function getShareUrl(activity) {
    if (!activity) return "";
    const origin =
      typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null"
        ? window.location.origin
        : "https://stravacoins.app";
    return `${origin}/#actividad-${activity.id}`;
  }

  async function handleCopyShareLink() {
    if (!shareActivity) return;
    const url = getShareUrl(shareActivity);
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopySuccess(true);
      showToast("¡Enlace copiado al portapapeles!", "success");
    } else {
      shareInputRef.current?.focus();
      shareInputRef.current?.select();
      showToast("No se pudo copiar automáticamente. Copialo desde el recuadro.", "error");
    }
  }

  async function handleNativeShare() {
    if (!shareActivity || typeof navigator === "undefined" || !navigator.share) return;
    const url = getShareUrl(shareActivity);
    try {
      await navigator.share({
        title: shareActivity.titulo,
        text: `Mirá esta actividad en StravaCoins: ${shareActivity.titulo} (${shareActivity.distanciaKm} km)`,
        url,
      });
    } catch {
      // Usuario canceló el diálogo nativo
    }
  }

  // ==========================================================================
  // GRABADOR GPS EN VIVO (CON SIMULADOR PALERMO + FOTO + PUBLICAR)
  // ==========================================================================
  useEffect(() => {
    if (recStatus !== "recording") return;
    const timer = setInterval(() => {
      setRecSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [recStatus]);

  useEffect(() => {
    if (recStatus !== "recording") return;

    if (simPalermo) {
      const stepTimer = setInterval(() => {
        simStepRef.current = (simStepRef.current + 1) % PALERMO_ROUTE_POINTS.length;
        const nextPt = PALERMO_ROUTE_POINTS[simStepRef.current];
        const incKm = recSport === "ciclismo" ? 0.24 : recSport === "correr" ? 0.14 : 0.08;
        setRecDistanceKm((d) => Number((d + incKm).toFixed(2)));
        setRecRoutePoints((pts) => [...pts, nextPt]);
      }, 1300);
      return () => clearInterval(stepTimer);
    } else if (typeof navigator !== "undefined" && navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (position.coords.accuracy > 50) return;
          const point = {
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            ele: position.coords.altitude ?? undefined,
          };
          const previousPoints = recGpsPointsRef.current;
          const previousPoint = previousPoints[previousPoints.length - 1];
          const distanceMeters = previousPoint ? haversineMeters(previousPoint, point) : 0;
          if (previousPoint && distanceMeters < 2) return;

          const nextPoints = [...previousPoints, point];
          recGpsPointsRef.current = nextPoints;
          setRecGpsPoints(nextPoints);
          setRecRoutePoints(mapRoutePoints(nextPoints));
          if (distanceMeters > 0) {
            setRecDistanceKm((distanceKm) =>
              Number((distanceKm + distanceMeters / 1000).toFixed(3))
            );
          }
        },
        (error) => {
          showToast(`No se pudo leer el GPS: ${error.message}`, "error");
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      showToast("Este dispositivo no ofrece geolocalización.", "error");
    }
  }, [recStatus, simPalermo, recSport, showToast]);

  const liveCoinsPreview = useMemo(() => {
    const rate = SPORT_META[recSport]?.coinsPerKm || 3;
    return Math.max(recDistanceKm > 0.1 ? 1 : 0, Math.round(recDistanceKm * rate));
  }, [recDistanceKm, recSport]);

  function handleStartRecording() {
    if (recStatus === "idle") {
      simStepRef.current = 0;
      setRecSeconds(0);
      setRecDistanceKm(0);
      recGpsPointsRef.current = [];
      setRecGpsPoints([]);
      setRecRoutePoints(
        simPalermo ? [PALERMO_ROUTE_POINTS[0]] : []
      );
    }
    setRecStatus("recording");
  }

  function handleOpenPublish() {
    setRecStatus("paused");
    const sportLabel = SPORT_META[recSport]?.label || "Entrenamiento";
    setPublishForm({
      titulo: `${sportLabel} en ${currentUser.ciudad}`,
      descripcion: "",
      foto: null,
      fotoFile: null,
    });
    setShowPublishModal(true);
  }

  function handleDiscardRecording() {
    setRecStatus("idle");
    setRecSeconds(0);
    setRecDistanceKm(0);
    recGpsPointsRef.current = [];
    setRecGpsPoints([]);
    setRecRoutePoints(simPalermo ? [PALERMO_ROUTE_POINTS[0]] : []);
    setShowPublishModal(false);
    showToast("Grabación descartada");
  }

  function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showToast("La foto debe estar en formato JPEG, PNG o WebP.", "error");
      e.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("La foto no puede superar los 10 MB.", "error");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPublishForm((prev) => ({ ...prev, foto: reader.result, fotoFile: file }));
    };
    reader.onerror = () => showToast("No se pudo leer la foto seleccionada.", "error");
    reader.readAsDataURL(file);
  }

  async function handlePublishActivity(e) {
    e.preventDefault();
    if (!canUseCurrentMode()) return;
    if (backendOnline && (simPalermo || recGpsPoints.length < 2)) {
      showToast("Para guardar en tu cuenta, desactiva la simulación y registra un recorrido GPS real.", "error");
      return;
    }

    const finalKm = backendOnline
      ? Number(recDistanceKm.toFixed(3))
      : Math.max(0.25, Number(recDistanceKm.toFixed(2)));
    const finalSec = backendOnline ? recSeconds : Math.max(30, recSeconds);
    if (backendOnline && (finalKm <= 0 || finalSec <= 0)) {
      showToast("La actividad necesita distancia y duración GPS registradas.", "error");
      return;
    }
    const earnedCoins = Math.max(
      2,
      Math.round(finalKm * (SPORT_META[recSport]?.coinsPerKm || 3))
    );
    const titulo = publishForm.titulo.trim() || "Entrenamiento GPS";
    const descripcion = publishForm.descripcion.trim();
    setPublishing(true);

    try {
      if (!backendOnline) {
        const demoActivity = {
          id: `demo-activity-${++localEntityIdRef.current}`,
          usuarioId: currentUser.id,
          titulo,
          descripcion,
          deporte: recSport,
          ciudad: currentUser.ciudad,
          distanciaKm: finalKm,
          duracionSeg: finalSec,
          fecha: new Date().toISOString(),
          ruta: recRoutePoints.length >= 2 ? recRoutePoints : [PALERMO_ROUTE_POINTS[0]],
          foto: publishForm.foto,
          kudos: 0,
          kudoActivo: false,
          coinsGanados: earnedCoins,
          comentariosCount: 0,
          comentarios: [],
        };
        setActivities((prev) => [demoActivity, ...prev]);
        setCoinsBalance((balance) => balance + earnedCoins);
        showToast(`Actividad de demostración publicada. Ganaste +${earnedCoins} StravaCoins.`, "success");
      } else {
        const saved = await apiRequest("/api/actividades/", {
          method: "POST",
          body: {
            titulo,
            descripcion,
            tipo_deporte: recSport,
            distancia_metros: Math.round(finalKm * 1000),
            duracion_segundos: finalSec,
            ruta_gps: recGpsPoints.map((point) => ({
              lat: point.lat,
              lon: point.lon,
              ...(point.ele == null ? {} : { ele: point.ele }),
            })),
          },
        });
        const savedActivity = mapApiActivity(saved, athletes);
        setActivities((prev) => [savedActivity, ...prev.filter((item) => item.id !== saved.id)]);
        setAthletes((prev) =>
          prev.map((athlete) =>
            athlete.id === currentUser.id
              ? { ...athlete, kmSemana: Number((athlete.kmSemana + finalKm).toFixed(1)) }
              : athlete
          )
        );

        const warnings = [];
        if (publishForm.fotoFile) {
          try {
            const formData = new FormData();
            formData.append("file", publishForm.fotoFile);
            const photo = await apiRequest(`/api/actividades/${saved.id}/foto`, {
              method: "POST",
              body: formData,
            });
            setActivities((prev) =>
              prev.map((item) =>
                item.id === saved.id
                  ? {
                      ...item,
                      foto: photo.foto_url.startsWith("http")
                        ? photo.foto_url
                        : `${API_BASE_URL}${photo.foto_url}`,
                    }
                  : item
              )
            );
          } catch (error) {
            warnings.push(`la foto no se guardó (${error.message})`);
          }
        }

        const today = new Date().toISOString().slice(0, 10);
        const todaysActivities = myActivities.filter(
          (activity) => activity.fecha.slice(0, 10) === today
        );
        const dailyDistanceMeters =
          Math.round((todaysActivities.reduce((sum, activity) => sum + activity.distanciaKm, 0) + finalKm) * 1000);
        const dailyMinutes = Math.max(
          1,
          Math.ceil(
            (todaysActivities.reduce((sum, activity) => sum + activity.duracionSeg, 0) + finalSec) / 60
          )
        );
        try {
          const syncResult = await apiRequest("/api/stravacoins/sincronizar-distancia", {
            method: "POST",
            body: {
              distancia_total_metros_dia: dailyDistanceMeters,
              minutos_actividad_reportados: dailyMinutes,
              deportes_detectados: [...new Set([...todaysActivities.map((activity) => activity.deporte), recSport])],
              fuente_datos: "strava_actividad",
            },
          });
          setCoinsBalance(syncResult.saldo_total_disponible);
          if (syncResult.stravacoins_acreditados_ahora > 0) {
            setAthletes((prev) =>
              prev.map((athlete) =>
                athlete.id === currentUser.id
                  ? {
                      ...athlete,
                      coinsSemana:
                        athlete.coinsSemana + syncResult.stravacoins_acreditados_ahora,
                    }
                  : athlete
              )
            );
          }
        } catch (error) {
          warnings.push(`la actividad se guardó, pero StravaCoins no se sincronizaron (${error.message})`);
        }
        showToast(
          warnings.length
            ? `Actividad publicada con advertencias: ${warnings.join("; ")}.`
            : "Actividad guardada y sincronizada con el servidor.",
          warnings.length ? "error" : "success"
        );
      }

      setShowPublishModal(false);
      setRecStatus("idle");
      setRecSeconds(0);
      setRecDistanceKm(0);
      recGpsPointsRef.current = [];
      setRecGpsPoints([]);
      setRecRoutePoints(simPalermo ? [PALERMO_ROUTE_POINTS[0]] : []);
      setPublishForm({ titulo: "", descripcion: "", foto: null, fotoFile: null });
      setActiveTab("inicio");
    } catch (error) {
      showToast(`No se pudo publicar la actividad: ${error.message}`, "error");
    } finally {
      setPublishing(false);
    }
  }

  // ==========================================================================
  // TIENDA STRAVACOINS: CANJE DE RECOMPENSAS Y TICKET EN VIVO (5 MIN)
  // ==========================================================================
  async function handleRedeemReward(reward) {
    if (!canUseCurrentMode()) return;
    if (coinsBalance < reward.cost) {
      showToast(`Te faltan ${reward.cost - coinsBalance} StravaCoins para este beneficio`, "error");
      return;
    }

    if (backendOnline) {
      if (!navigator.geolocation) {
        showToast("Este dispositivo no ofrece geolocalización para validar el canje.", "error");
        return;
      }
      try {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          });
        });
        const result = await apiRequest("/api/stravacoins/canjear", {
          method: "POST",
          body: {
            recompensa_id: reward.id,
            latitud_usuario: position.coords.latitude,
            longitud_usuario: position.coords.longitude,
          },
        });
        const wallet = await apiRequest("/api/stravacoins/billetera");
        const voucher = {
          id: result.canje_id,
          rewardId: reward.id,
          brand: result.comercio,
          title: result.recompensa,
          category: reward.category,
          cost: result.stravacoins_gastados,
          code: result.codigo_validacion_vivo,
          createdAt: result.fecha_canje,
          expiresAt: result.expira_validacion_en,
        };
        const secondsRemaining = Math.max(
          0,
          Math.ceil((new Date(result.expira_validacion_en) - new Date()) / 1000)
        );
        setCoinsBalance(wallet.saldo_disponible);
        setMyVouchers((prev) => [voucher, ...prev]);
        setActiveVoucherModal(voucher);
        setVoucherSecondsLeft(secondsRemaining);
        showToast(result.mensaje_pantalla, "success");
      } catch (error) {
        showToast(`No se pudo completar el canje: ${error.message}`, "error");
      }
      return;
    }

    setCoinsBalance((balance) => balance - reward.cost);
    const voucher = {
      id: `demo-voucher-${++localEntityIdRef.current}`,
      rewardId: reward.id,
      brand: reward.brand,
      title: reward.title,
      category: reward.category,
      cost: reward.cost,
      code: generateVoucherCode(),
      createdAt: new Date().toISOString(),
    };
    setMyVouchers((prev) => [voucher, ...prev]);
    setActiveVoucherModal(voucher);
    setVoucherSecondsLeft(300);
    showToast(`¡Canjeaste ${reward.brand}!`, "success");
  }

  // ==========================================================================
  // EDITAR PERFIL EN PESTAÑA "TÚ"
  // ==========================================================================
  function openEditProfile() {
    setEditProfileForm({
      nombre: currentUser.nombre,
      ciudad: currentUser.ciudad,
      bio: currentUser.bio,
      objetivoSemanalKm: currentUser.objetivoSemanalKm || "",
    });
    setShowEditProfileModal(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!canUseCurrentMode()) return;
    const nameParts = editProfileForm.nombre.trim().split(/\s+/).filter(Boolean);
    if (backendOnline) {
      try {
        const updated = await apiRequest("/api/usuarios/yo", {
          method: "PATCH",
          body: {
            nombre: nameParts[0] || currentUser.nombre,
            apellido: nameParts.slice(1).join(" ") || currentUser.apellido,
            ciudad: editProfileForm.ciudad.trim() || null,
            biografia: editProfileForm.bio.trim() || null,
          },
        });
        setAthletes((prev) =>
          prev.map((athlete) =>
            athlete.id === currentUser.id
              ? {
                  ...athlete,
                  nombre: [updated.nombre, updated.apellido].filter(Boolean).join(" "),
                  apellido: updated.apellido,
                  ciudad: updated.ciudad || "",
                  bio: updated.biografia || "",
                  objetivoSemanalKm: editProfileForm.objetivoSemanalKm
                    ? Math.max(5, Number(editProfileForm.objetivoSemanalKm))
                    : null,
                }
              : athlete
          )
        );
        setShowEditProfileModal(false);
        showToast("Perfil guardado. La meta semanal queda solo en este dispositivo.", "success");
      } catch (error) {
        showToast(`No se pudo guardar el perfil: ${error.message}`, "error");
      }
      return;
    }

    setAthletes((prev) =>
      prev.map((a) =>
        a.id === currentUser.id
          ? {
              ...a,
              nombre: editProfileForm.nombre.trim() || a.nombre,
              ciudad: editProfileForm.ciudad.trim() || a.ciudad,
              bio: editProfileForm.bio.trim(),
              objetivoSemanalKm: editProfileForm.objetivoSemanalKm
                ? Math.max(5, Number(editProfileForm.objetivoSemanalKm))
                : null,
            }
          : a
      )
    );
    setShowEditProfileModal(false);
    showToast("Perfil de demostración actualizado.", "success");
  }

  // ==========================================================================
  // DATOS DERIVADOS (FILTROS, ESTADÍSTICAS, RANKING)
  // ==========================================================================
  const filteredFeed = useMemo(() => {
    if (feedSportFilter === "todos") return activities;
    return activities.filter((a) => a.deporte === feedSportFilter);
  }, [activities, feedSportFilter]);

  const myActivities = activities.filter((activity) => activity.usuarioId === currentUser.id);
  const myTotalKm = Number(
    myActivities.reduce((sum, activity) => sum + activity.distanciaKm, 0).toFixed(1)
  );
  const myKmBySport = (() => {
    const totals = { correr: 0, ciclismo: 0, caminata: 0 };
    myActivities.forEach((activity) => {
      if (totals[activity.deporte] != null) {
        totals[activity.deporte] += activity.distanciaKm;
      }
    });
    return totals;
  })();

  // Filtro en tiempo real para "Explorar atletas"
  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return athletes.filter((ath) => {
      const matchesChip =
        searchChip === "Todos" ||
        (searchChip === "Correr" && ath.deporte === "correr") ||
        (searchChip === "Ciclismo" && ath.deporte === "ciclismo") ||
        (searchChip === "Buenos Aires" && ath.ciudad.toLowerCase().includes("buenos aires")) ||
        (searchChip === "Córdoba" && ath.ciudad.toLowerCase().includes("córdoba"));

      if (!matchesChip) return false;
      if (!q) return true;
      return (
        ath.nombre.toLowerCase().includes(q) ||
        (ath.handle || "").toLowerCase().includes(q) ||
        ath.ciudad.toLowerCase().includes(q) ||
        (SPORT_META[ath.deporte]?.label || ath.deporte).toLowerCase().includes(q)
      );
    });
  }, [athletes, searchQuery, searchChip]);

  // Filtro en tiempo real para la Tienda StravaCoins
  const filteredRewards = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return rewards.filter((item) => {
      const matchesCat = storeCategory === "Todos" || item.category === storeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.brand.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [rewards, storeSearch, storeCategory]);

  const storeCategories = useMemo(
    () => ["Todos", ...new Set(rewards.map((item) => item.category))],
    [rewards]
  );

  const weeklyRanking = useMemo(
    () =>
      [...(backendOnline
        ? athletes.filter((athlete) => rankingUserIds.includes(athlete.id))
        : athletes
      )].sort((a, b) => b.kmSemana - a.kmSemana),
    [athletes, backendOnline, rankingUserIds]
  );

  const selectedAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) || null,
    [athletes, selectedAthleteId]
  );

  const selectedAthleteActivities = useMemo(
    () => (selectedAthlete ? activities.filter((a) => a.usuarioId === selectedAthlete.id) : []),
    [activities, selectedAthlete]
  );

  const activeCommentActivity = useMemo(
    () => activities.find((a) => a.id === commentActivityId) || null,
    [activities, commentActivityId]
  );

  // ==========================================================================
  // RENDERIZADO DE TARJETA DE ACTIVIDAD (REUTILIZABLE EN FEED Y PERFILES)
  // ==========================================================================
  function renderActivityCard(act) {
    const author = athletes.find((a) => a.id === act.usuarioId) || currentUser;
    const SportIcon = SPORT_META[act.deporte]?.icon || Footprints;
    const isOwner = act.usuarioId === currentUser.id;

    return (
      <article
        key={act.id}
        id={`actividad-${act.id}`}
        className="bg-white border-y border-slate-200/80 sm:border sm:rounded-2xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3"
      >
        {/* Cabecera cliqueable del atleta */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => openAthleteProfile(author.id)}
            className="flex items-center gap-2.5 text-left group"
          >
            <div
              className={`w-10 h-10 rounded-full ${author.avatarColor} text-white font-black text-xs flex items-center justify-center shadow-sm group-hover:scale-105 transition`}
            >
              {getInitials(author.nombre)}
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 group-hover:text-[#FC4C02] transition leading-tight">
                {author.nombre}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                <SportIcon className="w-3 h-3 text-[#FC4C02]" />
                <span>{formatRelativeTime(act.fecha)}</span>
                <span>•</span>
                <span>{act.ciudad}</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            {act.coinsGanados != null && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-extrabold">
                <Coins className="w-3 h-3 text-amber-500" />+{act.coinsGanados}
              </span>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={() => handleDeleteActivity(act.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                title="Eliminar actividad"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Título y descripción */}
        <div>
          <h3 className="text-[16px] font-extrabold text-slate-900 leading-snug">
            {act.titulo}
          </h3>
          {act.descripcion && (
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{act.descripcion}</p>
          )}
        </div>

        {/* Métricas (Distancia, Ritmo, Tiempo) */}
        <div className="grid grid-cols-3 gap-2 py-2 px-3 rounded-xl bg-slate-50 border border-slate-100">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
              Distancia
            </div>
            <div className="text-sm font-black text-slate-900">
              {act.distanciaKm.toFixed(2)}{" "}
              <span className="text-[11px] font-semibold text-slate-500">km</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
              Ritmo
            </div>
            <div className="text-sm font-black text-slate-900">
              {formatPace(act.distanciaKm, act.duracionSeg, act.deporte)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
              Tiempo
            </div>
            <div className="text-sm font-black text-slate-900">
              {formatDuration(act.duracionSeg)}
            </div>
          </div>
        </div>

        {/* Mapa SVG nítido */}
        <RouteMapSVG points={act.ruta} sport={act.deporte} heightClass="h-36" />

        {/* Foto opcional */}
        {act.foto && (
          <Image
            src={act.foto}
            alt={act.titulo}
            width={720}
            height={440}
            unoptimized
            className="w-full h-44 object-cover rounded-xl border border-slate-100"
          />
        )}

        {/* Contadores */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-b border-slate-100 pb-2">
          <span className="font-semibold">{act.kudos} kudos</span>
          <button
            type="button"
            onClick={() => openComments(act.id)}
            className="font-semibold hover:text-[#FC4C02]"
          >
            {act.comentariosCount ?? act.comentarios.length}{" "}
            {(act.comentariosCount ?? act.comentarios.length) === 1 ? "comentario" : "comentarios"}
          </button>
        </div>

        {/* Botones sociales */}
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => handleToggleKudo(act.id)}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition ${
              act.kudoActivo
                ? "text-[#FC4C02] bg-orange-50"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${act.kudoActivo ? "fill-[#FC4C02]" : ""}`} />
            Kudo
          </button>

          <button
            type="button"
            onClick={() => openComments(act.id)}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
          >
            <MessageCircle className="w-4 h-4" />
            Comentar
          </button>

          <button
            type="button"
            onClick={() => openShareSheet(act)}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
          >
            <Share2 className="w-4 h-4" />
            Compartir
          </button>
        </div>
      </article>
    );
  }

  // ==========================================================================
  // RENDER PRINCIPAL CON MARCO MÓVIL EN ESCRITORIO
  // ==========================================================================
  return (
    <div className="min-h-screen w-full bg-slate-200 sm:py-5 flex items-center justify-center font-sans text-slate-900 antialiased">
      {/* Contenedor móvil: pantalla completa en celular, marco de teléfono en escritorio */}
      <div className="w-full max-w-[430px] mx-auto min-h-screen sm:min-h-[820px] sm:max-h-[860px] bg-slate-50 sm:rounded-[2.5rem] sm:border-[6px] sm:border-slate-900 shadow-2xl relative flex flex-col overflow-hidden">
        {/* Toast Flotante */}
        {toast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[60] w-[90%] max-w-[380px] pointer-events-none">
            <div
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold shadow-xl flex items-center justify-between text-white pointer-events-auto ${
                toast.type === "error"
                  ? "bg-red-600"
                  : toast.type === "success"
                  ? "bg-emerald-600"
                  : "bg-slate-900"
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 opacity-80 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* HEADER SUPERIOR                                                  */}
        {/* ================================================================ */}
        <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <span className="text-xl font-black tracking-tighter text-[#FC4C02]">STRAVA</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                backendOnline
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              }`}
            >
              {backendOnline ? (
                <Wifi className="w-2.5 h-2.5" />
              ) : (
                <WifiOff className="w-2.5 h-2.5" />
              )}
              {authToken ? (backendOnline ? "En vivo" : "Sin conexión") : "Modo Demo"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Píldora de saldo StravaCoins -> acceso directo a Tienda */}
            <button
              type="button"
              onClick={() => setActiveTab("tienda")}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-xs font-black hover:bg-amber-100 transition mr-0.5"
              title="Ir a la tienda de StravaCoins"
            >
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              {coinsBalance}
            </button>

            {/* Botón Refresh manual */}
            <button
              type="button"
              onClick={() => checkAndSyncBackend(true)}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-700 transition"
              title="Actualizar novedades"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-[#FC4C02]" : ""}`} />
            </button>

            {/* Botón Buscador real */}
            <button
              type="button"
              onClick={() => setShowSearchModal(true)}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-700 transition"
              title="Explorar atletas"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Botón Login / Cuenta */}
            <button
              type="button"
              onClick={() => (authToken ? handleLogout() : setShowAuthModal(true))}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-700 transition"
              title="Cuenta / Iniciar sesión"
            >
              {authToken ? (
                <LogOut className="w-4 h-4 text-[#FC4C02]" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* ================================================================ */}
        {/* CONTENIDO PRINCIPAL CON SCROLL                                   */}
        {/* ================================================================ */}
        <main className="flex-1 overflow-y-auto pb-24">
          {/* ============================================================== */}
          {/* TAB 1: INICIO (FEED SOCIAL MULTIUSUARIO)                       */}
          {/* ============================================================== */}
          {activeTab === "inicio" && (
            <div className="space-y-3 pb-4">
              {/* Filtros rápidos de deporte */}
              <div className="bg-white px-4 py-2.5 flex items-center gap-2 overflow-x-auto border-b border-slate-200/70">
                {[
                  { id: "todos", label: "Todos" },
                  { id: "correr", label: "Correr" },
                  { id: "ciclismo", label: "Ciclismo" },
                  { id: "caminata", label: "Caminata" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFeedSportFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                      feedSportFilter === f.id
                        ? "bg-[#FC4C02] text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Lista de actividades */}
              <div className="sm:px-3 space-y-3">
                {filteredFeed.length === 0 ? (
                  <div className="mx-4 rounded-2xl border border-slate-200 bg-white p-6 text-center">
                    <p className="text-sm font-bold text-slate-700">
                      {backendOnline
                        ? "Todavía no hay actividades para mostrar."
                        : "No hay actividades en esta vista."}
                    </p>
                  </div>
                ) : (
                  filteredFeed.map((act) => renderActivityCard(act))
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: GRABAR (GPS EN VIVO + SIMULADOR PALERMO + FOTO)         */}
          {/* ============================================================== */}
          {activeTab === "grabar" && (
            <div className="p-4 space-y-4">
              {/* Estado y toggle simulador */}
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      recStatus === "recording"
                        ? "bg-red-500 animate-pulse"
                        : recStatus === "paused"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                  />
                  <span className="text-xs font-extrabold text-slate-800">
                    {recStatus === "recording"
                      ? "Grabando recorrido..."
                      : recStatus === "paused"
                      ? "Actividad en pausa"
                      : "GPS listo para salir"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSimPalermo((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                    simPalermo
                      ? "bg-orange-50 border-[#FC4C02] text-[#FC4C02]"
                      : "bg-slate-100 border-slate-200 text-slate-600"
                  }`}
                >
                  Simular Palermo: {simPalermo ? "ON" : "OFF"}
                </button>
              </div>

              {/* Selector de deporte */}
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(SPORT_META).map(([key, meta]) => {
                  const Icon = meta.icon;
                  const active = recSport === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={recStatus !== "idle"}
                      onClick={() => setRecSport(key)}
                      className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition ${
                        active
                          ? "bg-orange-50 border-[#FC4C02] text-[#FC4C02] shadow-sm"
                          : "bg-white border-slate-200 text-slate-600"
                      } disabled:opacity-60`}
                    >
                      <Icon className="w-4 h-4" />
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {/* Mapa en vivo */}
              <RouteMapSVG
                points={recRoutePoints}
                sport={recSport}
                heightClass="h-52"
                live={recStatus === "recording"}
              />

              {/* Panel de telemetría */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                <div className="grid grid-cols-3 text-center divide-x divide-slate-100">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-500">Tiempo</div>
                    <div className="text-2xl font-black tabular-nums mt-0.5">
                      {formatDuration(recSeconds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-500">
                      Distancia
                    </div>
                    <div className="text-2xl font-black tabular-nums text-[#FC4C02] mt-0.5">
                      {recDistanceKm.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-bold">km</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-500">Ritmo</div>
                    <div className="text-lg font-black tabular-nums mt-1">
                      {formatPace(recDistanceKm, recSeconds, recSport)}
                    </div>
                  </div>
                </div>

                {/* Preview de StravaCoins ganados en vivo */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <Coins className="w-4 h-4 text-amber-500" />
                    StravaCoins estimados
                  </div>
                  <span className="text-sm font-black text-amber-700">
                    +{liveCoinsPreview} SC
                  </span>
                </div>

                {/* Controles de grabación */}
                <div className="flex items-center justify-center gap-4 pt-1">
                  {recStatus === "idle" && (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      className="w-20 h-20 rounded-full bg-[#FC4C02] hover:bg-[#e34402] text-white font-black text-xs shadow-xl shadow-orange-500/30 flex flex-col items-center justify-center gap-1 active:scale-95 transition"
                    >
                      <Play className="w-7 h-7 fill-white ml-0.5" />
                      INICIAR
                    </button>
                  )}

                  {recStatus === "recording" && (
                    <button
                      type="button"
                      onClick={() => setRecStatus("paused")}
                      className="w-20 h-20 rounded-full bg-slate-900 text-white font-black text-xs shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition"
                    >
                      <Pause className="w-7 h-7 fill-white" />
                      PAUSA
                    </button>
                  )}

                  {recStatus === "paused" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRecStatus("recording")}
                        className="w-16 h-16 rounded-full bg-[#FC4C02] text-white font-bold text-[11px] shadow-lg flex flex-col items-center justify-center gap-0.5"
                      >
                        <Play className="w-5 h-5 fill-white ml-0.5" />
                        Seguir
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenPublish}
                        className="px-5 h-16 rounded-full bg-slate-900 text-white font-black text-xs shadow-xl flex items-center gap-2 active:scale-95 transition"
                      >
                        <Square className="w-4 h-4 fill-white" />
                        Finalizar y Publicar
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: TIENDA STRAVACOINS (BENEFICIOS, MIS CANJES, RANKING)    */}
          {/* ============================================================== */}
          {activeTab === "tienda" && (
            <div className="p-4 space-y-4">
              {/* Banner de saldo StravaCoins */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-5 shadow-lg relative overflow-hidden">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-amber-400 font-extrabold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Billetera StravaCoins
                    </div>
                    <div className="text-3xl font-black mt-1 tracking-tight">
                      {coinsBalance}{" "}
                      <span className="text-sm font-bold text-amber-300">
                        StravaCoins disponibles
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Canjeá tus kilómetros por descuentos en marcas, gimnasios, bebidas y peajes.
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <Coins className="w-6 h-6 text-amber-400" />
                  </div>
                </div>
              </div>

              {/* Sub-tabs: Beneficios | Mis Canjes | Ranking */}
              <div className="grid grid-cols-3 bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
                {[
                  { id: "beneficios", label: "Beneficios" },
                  { id: "canjes", label: `Mis Canjes (${myVouchers.length})` },
                  { id: "ranking", label: "Ranking" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStoreSubTab(tab.id)}
                    className={`py-2 text-xs font-bold rounded-xl transition ${
                      storeSubTab === tab.id
                        ? "bg-[#FC4C02] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* --- SUB-TAB: BENEFICIOS --- */}
              {storeSubTab === "beneficios" && (
                <div className="space-y-3">
                  {/* Buscador de beneficios */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={storeSearch}
                      onChange={(e) => setStoreSearch(e.target.value)}
                      placeholder="Buscar Adidas, Nike, Forus, Powerade, peajes..."
                      className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-medium outline-none focus:border-[#FC4C02] focus:ring-2 focus:ring-orange-100"
                    />
                    {storeSearch && (
                      <button
                        type="button"
                        onClick={() => setStoreSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Categorías */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {storeCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setStoreCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                          storeCategory === cat
                            ? "bg-slate-900 text-white"
                            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Tarjetas de recompensas */}
                  {filteredRewards.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
                      <Tag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-600">
                        {backendOnline && rewards.length === 0
                          ? "No hay beneficios cargados en el catálogo."
                          : "No encontramos beneficios con ese filtro."}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredRewards.map((item) => {
                        const canAfford = coinsBalance >= item.cost;
                        return (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm flex flex-col gap-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-10 h-10 rounded-xl ${item.accent} font-black text-xs flex items-center justify-center shrink-0 shadow-sm`}
                                >
                                  {getInitials(item.brand)}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-black text-slate-900">
                                      {item.brand}
                                    </span>
                                    <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-orange-50 text-[#FC4C02]">
                                      {item.badge}
                                    </span>
                                  </div>
                                  <h4 className="text-sm font-extrabold text-slate-800 leading-snug mt-0.5">
                                    {item.title}
                                  </h4>
                                </div>
                              </div>
                            </div>

                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              {item.description}
                            </p>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <div className="flex items-center gap-1 text-xs font-black text-amber-700">
                                <Coins className="w-4 h-4 text-amber-500" />
                                {item.cost} Coins
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRedeemReward(item)}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                                  canAfford
                                    ? "bg-[#FC4C02] hover:bg-[#e34402] text-white shadow-sm active:scale-95"
                                    : "bg-slate-100 text-slate-400 cursor-not-allowed"
                                }`}
                              >
                                {canAfford ? "Canjear" : "Saldo insuficiente"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* --- SUB-TAB: MIS CANJES --- */}
              {storeSubTab === "canjes" && (
                <div className="space-y-3">
                  {myVouchers.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 space-y-2">
                      <Ticket className="w-10 h-10 text-slate-300 mx-auto" />
                      <h4 className="text-sm font-extrabold text-slate-800">
                        Todavía no canjeaste beneficios
                      </h4>
                      <p className="text-xs text-slate-500">
                        Elegí un beneficio disponible para generar tu código de validación.
                      </p>
                      <button
                        type="button"
                        onClick={() => setStoreSubTab("beneficios")}
                        className="mt-2 px-4 py-2 rounded-xl bg-[#FC4C02] text-white text-xs font-bold"
                      >
                        Explorar Beneficios
                      </button>
                    </div>
                  ) : (
                    myVouchers.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setActiveVoucherModal(v);
                          setVoucherSecondsLeft(
                            v.expiresAt
                              ? Math.max(0, Math.ceil((new Date(v.expiresAt) - new Date()) / 1000))
                              : 300
                          );
                        }}
                        className="w-full text-left bg-white rounded-2xl p-4 border border-slate-200 shadow-sm hover:border-[#FC4C02] transition flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-[10px] uppercase font-extrabold text-[#FC4C02]">
                            {v.brand}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900">{v.title}</div>
                          <div className="text-xs font-mono font-bold text-slate-600">
                            Código: {v.code}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            Ver ticket
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* --- SUB-TAB: RANKING SEMANAL (ATLETAS CLIQUEABLES) --- */}
              {storeSubTab === "ranking" && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Ranking Semanal</h3>
                      <p className="text-[11px] text-slate-500">
                        Tocá cualquier atleta para ver su perfil
                      </p>
                    </div>
                    <Trophy className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {weeklyRanking.map((ath, idx) => (
                      <button
                        key={ath.id}
                        type="button"
                        onClick={() => openAthleteProfile(ath.id)}
                        className={`w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition text-left ${
                          ath.id === currentUser.id ? "bg-orange-50/50" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                              idx === 0
                                ? "bg-amber-400 text-white"
                                : idx === 1
                                ? "bg-slate-300 text-slate-800"
                                : idx === 2
                                ? "bg-amber-700 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div
                            className={`w-9 h-9 rounded-full ${ath.avatarColor} text-white font-black text-xs flex items-center justify-center`}
                          >
                            {getInitials(ath.nombre)}
                          </div>
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {ath.nombre}
                            </div>
                            <div className="text-[11px] text-slate-500">{ath.ciudad}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-black text-slate-900">
                            {ath.kmSemana} km
                          </div>
                          <div className="text-[11px] font-bold text-amber-600 flex items-center justify-end gap-0.5">
                            <Coins className="w-3 h-3" />+{ath.coinsSemana} SC
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: TÚ (PERFIL PROPIO + 4 TARJETAS DE ESTADÍSTICAS CLIQUEABLES) */}
          {/* ============================================================== */}
          {activeTab === "tu" && (
            <div className="p-4 space-y-4">
              {/* Tarjeta principal de perfil */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-14 h-14 rounded-full ${currentUser.avatarColor} text-white font-black text-xl flex items-center justify-center shadow-md`}
                    >
                      {getInitials(currentUser.nombre)}
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900 leading-tight">
                        {currentUser.nombre}
                      </h2>
                      <p className="text-xs text-slate-500 font-medium">
                        {currentUser.handle} • {currentUser.ciudad}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={openEditProfile}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                </div>

                {currentUser.bio && (
                  <p className="text-xs text-slate-600 leading-relaxed">{currentUser.bio}</p>
                )}
              </div>

              {/* 4 Tarjetas de estadísticas CLIQUEABLES */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* 1. Actividades */}
                <button
                  type="button"
                  onClick={() => setShowMyActivitiesModal(true)}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm hover:border-[#FC4C02] hover:bg-orange-50/30 transition text-left group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">Actividades</span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#FC4C02]" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {myActivities.length}
                  </div>
                  <div className="text-[10px] font-semibold text-[#FC4C02] mt-0.5">
                    Ver mis entrenamientos
                  </div>
                </button>

                {/* 2. Kilómetros */}
                <button
                  type="button"
                  onClick={() => setShowKmSummaryModal(true)}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm hover:border-[#FC4C02] hover:bg-orange-50/30 transition text-left group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">Kilómetros</span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#FC4C02]" />
                  </div>
                  <div className="text-2xl font-black text-[#FC4C02] mt-1">
                    {myTotalKm} <span className="text-xs font-bold text-slate-500">km</span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                    Ver desglose y meta
                  </div>
                </button>

                {/* 3. StravaCoins -> navega directo a Tienda */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("tienda");
                    setStoreSubTab("beneficios");
                  }}
                  className="bg-amber-50/80 rounded-2xl p-3.5 border border-amber-200 shadow-sm hover:border-amber-400 transition text-left group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-800">StravaCoins</span>
                    <ChevronRight className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black text-amber-700 mt-1 flex items-center gap-1">
                    <Coins className="w-5 h-5 text-amber-500" />
                    {coinsBalance}
                  </div>
                  <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                    Ir a la Tienda
                  </div>
                </button>

                {/* 4. Seguidores / Siguiendo */}
                <button
                  type="button"
                  onClick={() => setShowFollowModal("siguiendo")}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-sm hover:border-[#FC4C02] hover:bg-orange-50/30 transition text-left group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">Comunidad</span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#FC4C02]" />
                  </div>
                  <div className="text-lg font-black text-slate-900 mt-1.5">
                    {currentUser.seguidores ?? "—"}{" "}
                    <span className="text-[11px] font-semibold text-slate-500">/</span>{" "}
                    {currentUser.siguiendo}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                    Seguidores / Siguiendo
                  </div>
                </button>
              </div>

              {/* Actividades personales recientes */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Tus actividades recientes
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowMyActivitiesModal(true)}
                    className="text-xs font-bold text-[#FC4C02]"
                  >
                    Ver todas
                  </button>
                </div>

                {myActivities.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center border border-slate-200">
                    <p className="text-xs text-slate-500">
                      Todavía no registraste actividades. ¡Grabá tu primer recorrido!
                    </p>
                  </div>
                ) : (
                  myActivities.slice(0, 3).map((act) => renderActivityCard(act))
                )}
              </div>
            </div>
          )}
        </main>

        {/* ================================================================ */}
        {/* BARRA DE NAVEGACIÓN INFERIOR (4 PESTAÑAS: INICIO, GRABAR, TIENDA, TÚ) */}
        {/* ================================================================ */}
        <nav className="absolute bottom-0 inset-x-0 bg-white border-t border-slate-200 px-3 pt-2 pb-3 grid grid-cols-4 items-center z-30">
          {[
            { id: "inicio", label: "Inicio", icon: Home },
            { id: "grabar", label: "Grabar", icon: Play },
            { id: "tienda", label: "Tienda", icon: ShoppingBag },
            { id: "tu", label: "Tú", icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedAthleteId(null);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center gap-1 py-1 rounded-xl transition ${
                  active ? "text-[#FC4C02]" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition ${
                    active ? "bg-orange-50" : ""
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active && item.id === "grabar" ? "fill-[#FC4C02]" : ""}`} />
                </div>
                <span className="text-[10px] font-extrabold">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* ================================================================ */}
        {/* MODAL 1: BUSCADOR REAL "EXPLORAR ATLETAS"                        */}
        {/* ================================================================ */}
        {showSearchModal && (
          <div className="absolute inset-0 z-50 bg-white flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre, @usuario, ciudad o deporte..."
                  autoFocus
                  className="w-full pl-9 pr-8 py-2.5 bg-slate-100 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:ring-2 focus:ring-[#FC4C02]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="px-2 py-2 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                Cerrar
              </button>
            </div>

            {/* Chips de filtro rápido */}
            <div className="px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto border-b border-slate-100">
              {["Todos", "Correr", "Ciclismo", "Buenos Aires", "Córdoba"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSearchChip(chip)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    searchChip === chip
                      ? "bg-[#FC4C02] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Resultados en tiempo real */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {filteredAthletes.length}{" "}
                {filteredAthletes.length === 1 ? "atleta encontrado" : "atletas encontrados"}
              </div>

              {filteredAthletes.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Search className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-600">
                    No encontramos atletas para &quot;{searchQuery}&quot;
                  </p>
                  <p className="text-xs text-slate-400">
                    Probá buscando por Sofía, Lucas, Córdoba o Ciclismo.
                  </p>
                </div>
              ) : (
                filteredAthletes.map((ath) => (
                  <div
                    key={ath.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => openAthleteProfile(ath.id)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <div
                        className={`w-11 h-11 rounded-full ${ath.avatarColor} text-white font-black text-xs flex items-center justify-center shrink-0`}
                      >
                        {getInitials(ath.nombre)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {ath.nombre}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {ath.handle} • {ath.ciudad} •{" "}
                          <span className="capitalize font-semibold text-[#FC4C02]">
                            {SPORT_META[ath.deporte]?.label || ath.deporte}
                          </span>
                        </div>
                      </div>
                    </button>

                    {ath.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(ath.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 flex items-center gap-1 transition ${
                          ath.esSeguido
                            ? "bg-white border border-slate-300 text-slate-700"
                            : "bg-[#FC4C02] text-white"
                        }`}
                      >
                        {ath.esSeguido ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        {ath.esSeguido ? "Siguiendo" : "Seguir"}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 2: PERFIL COMPLETO DE OTRO ATLETA                          */}
        {/* ================================================================ */}
        {selectedAthlete && (
          <div className="absolute inset-0 z-50 bg-slate-50 flex flex-col">
            <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="font-extrabold text-sm text-slate-900">Perfil de Atleta</div>
              <button
                type="button"
                onClick={() => setSelectedAthleteId(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-14 h-14 rounded-full ${selectedAthlete.avatarColor} text-white font-black text-xl flex items-center justify-center shadow-md`}
                    >
                      {getInitials(selectedAthlete.nombre)}
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900 leading-tight">
                        {selectedAthlete.nombre}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {selectedAthlete.handle} • {selectedAthlete.ciudad}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-orange-50 text-[#FC4C02] text-[10px] font-extrabold uppercase">
                        {SPORT_META[selectedAthlete.deporte]?.label || selectedAthlete.deporte}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{selectedAthlete.bio}</p>

                <button
                  type="button"
                  onClick={() => handleToggleFollow(selectedAthlete.id)}
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                    selectedAthlete.esSeguido
                      ? "bg-slate-100 text-slate-800 border border-slate-200"
                      : "bg-[#FC4C02] text-white shadow-sm"
                  }`}
                >
                  {selectedAthlete.esSeguido ? (
                    <>
                      <UserCheck className="w-4 h-4" /> Siguiendo
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" /> Seguir atleta
                    </>
                  )}
                </button>

                {/* Estadísticas del atleta */}
                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center">
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {selectedAthleteActivities.length}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold">Activ.</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-[#FC4C02]">
                      {selectedAthlete.kmSemana}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold">Km sem.</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {selectedAthlete.seguidores ?? "—"}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold">Seguidores</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {selectedAthlete.siguiendo ?? "—"}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold">Siguiendo</div>
                  </div>
                </div>
              </div>

              {/* Actividades del atleta */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Actividades de {selectedAthlete.nombre.split(" ")[0]}
                </h3>
                {selectedAthleteActivities.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-slate-200">
                    Este atleta todavía no publicó actividades.
                  </div>
                ) : (
                  selectedAthleteActivities.map((act) => renderActivityCard(act))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 3: COMENTARIOS DE ACTIVIDAD                                */}
        {/* ================================================================ */}
        {activeCommentActivity && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-4 max-h-[80%] flex flex-col shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <h3 className="font-extrabold text-sm text-slate-900 truncate">
                    Comentarios • {activeCommentActivity.titulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCommentActivityId(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                {commentLoading ? (
                  <p className="text-xs text-center text-slate-400 py-8">Cargando comentarios...</p>
                ) : commentError ? (
                  <p role="alert" className="text-xs text-center text-red-600 py-8">
                    {commentError}
                  </p>
                ) : activeCommentActivity.comentarios.length === 0 ? (
                  <p className="text-xs text-center text-slate-400 py-8">
                    Sé el primero en dejarle un mensaje de aliento.
                  </p>
                ) : (
                  activeCommentActivity.comentarios.map((c) => {
                    const cAuthor = athletes.find((a) => a.id === c.usuarioId) || currentUser;
                    const authorName = c.nombreUsuario || cAuthor.nombre;
                    return (
                      <div key={c.id} className="bg-slate-50 rounded-2xl p-3 flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => openAthleteProfile(cAuthor.id)}
                          className={`w-8 h-8 rounded-full ${cAuthor.avatarColor} text-white font-black text-[10px] flex items-center justify-center shrink-0`}
                        >
                          {getInitials(authorName)}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openAthleteProfile(cAuthor.id)}
                              className="text-xs font-extrabold text-slate-900 hover:text-[#FC4C02]"
                            >
                              {authorName}
                            </button>
                            <span className="text-[10px] text-slate-400">
                              {formatRelativeTime(c.fecha)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 mt-1">{c.texto}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleAddComment} className="pt-2.5 flex gap-2 border-t border-slate-100">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Escribí un comentario..."
                  className="flex-1 px-3.5 py-2.5 text-xs bg-slate-100 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-[#FC4C02]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#FC4C02] text-white text-xs font-extrabold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 4: COMPARTIR ACTIVIDAD (CON COPIADO REAL AL PORTAPAPELES)  */}
        {/* ================================================================ */}
        {shareActivity && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">Compartir actividad</h3>
                <button
                  type="button"
                  onClick={() => setShareActivity(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs font-extrabold text-slate-900">{shareActivity.titulo}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {shareActivity.distanciaKm} km • {formatDuration(shareActivity.duracionSeg)}
                </div>
              </div>

              {/* Input seleccionable con la URL completa */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500">
                  Enlace de la actividad
                </label>
                <input
                  ref={shareInputRef}
                  type="text"
                  readOnly
                  value={getShareUrl(shareActivity)}
                  onFocus={(e) => e.target.select()}
                  onClick={(e) => e.target.select()}
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-700 outline-none focus:border-[#FC4C02]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className={`py-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                    copySuccess
                      ? "bg-emerald-600 text-white"
                      : "bg-[#FC4C02] hover:bg-[#e34402] text-white"
                  }`}
                >
                  {copySuccess ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copySuccess ? "¡Enlace copiado!" : "Copiar enlace"}
                </button>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Mirá mi actividad en StravaCoins: ${shareActivity.titulo} (${shareActivity.distanciaKm} km) ${getShareUrl(
                      shareActivity
                    )}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  WhatsApp
                </a>
              </div>

              {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  Más opciones del dispositivo
                </button>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 5: TICKET DE VALIDACIÓN EN VIVO (STRAVACOINS 05:00)        */}
        {/* ================================================================ */}
        {activeVoucherModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-5">
            <div className="w-full bg-white rounded-3xl overflow-hidden shadow-2xl">
              <div className="bg-gradient-to-r from-[#FC4C02] to-amber-500 p-5 text-white text-center relative">
                <button
                  type="button"
                  onClick={() => setActiveVoucherModal(null)}
                  className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-black/20 hover:bg-black/30"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 text-[10px] font-black uppercase tracking-wider mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Ticket de Canje Activo
                </div>
                <h3 className="text-lg font-black">{activeVoucherModal.brand}</h3>
                <p className="text-xs opacity-95 mt-0.5">{activeVoucherModal.title}</p>
              </div>

              <div className="p-5 text-center space-y-4">
                <div className="w-28 h-28 mx-auto rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center">
                  <Ticket className="w-12 h-12 text-[#FC4C02]" />
                </div>

                <div className="py-3 px-4 rounded-2xl bg-slate-50 border-2 border-dashed border-[#FC4C02]/40">
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">
                    Código de Validación
                  </div>
                  <div className="text-2xl font-black tracking-widest text-slate-900 mt-0.5 font-mono">
                    {activeVoucherModal.code}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 text-sm font-extrabold">
                  <Clock
                    className={`w-4 h-4 ${
                      voucherSecondsLeft < 60 ? "text-red-600" : "text-[#FC4C02]"
                    }`}
                  />
                  <span className="tabular-nums">
                    {voucherSecondsLeft > 0
                      ? `Válido por ${formatDuration(voucherSecondsLeft)}`
                      : "Ticket expirado"}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">
                  Presentá este código en caja o ingresalo en la web oficial del comercio antes de que termine el contador.
                </p>

                <button
                  type="button"
                  onClick={() => setActiveVoucherModal(null)}
                  className="w-full py-3 rounded-xl bg-slate-900 text-white font-bold text-xs"
                >
                  Guardar en Mis Canjes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 6: PUBLICAR ACTIVIDAD GRABADA (CON FOTO)                   */}
        {/* ================================================================ */}
        {showPublishModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 flex items-end">
            <form
              onSubmit={handlePublishActivity}
              className="w-full bg-white rounded-t-3xl p-5 max-h-[88%] overflow-y-auto space-y-3.5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">
                  Finalizar y Publicar
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <div>
                  <div className="text-[10px] font-bold text-slate-500">DISTANCIA</div>
                  <div className="text-sm font-black text-[#FC4C02]">
                    {(backendOnline ? recDistanceKm : Math.max(0.25, recDistanceKm)).toFixed(2)} km
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500">TIEMPO</div>
                  <div className="text-sm font-black">
                    {formatDuration(backendOnline ? recSeconds : Math.max(30, recSeconds))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500">COINS</div>
                  <div className="text-sm font-black text-amber-600">
                    {backendOnline ? "Sincronización" : `+${Math.max(2, liveCoinsPreview)} SC`}
                  </div>
                </div>
              </div>

              <input
                required
                type="text"
                placeholder="Título de la actividad"
                value={publishForm.titulo}
                onChange={(e) => setPublishForm({ ...publishForm, titulo: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
              />

              <textarea
                rows={2}
                placeholder="Contá cómo estuvo el entrenamiento..."
                value={publishForm.descripcion}
                onChange={(e) => setPublishForm({ ...publishForm, descripcion: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
              />

              <div>
                <label className="flex items-center justify-center gap-2 w-full py-2.5 border-2 border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-600 cursor-pointer hover:border-[#FC4C02] hover:text-[#FC4C02]">
                  <Camera className="w-4 h-4" />
                  {publishForm.foto ? "Cambiar foto" : "Subir foto del recorrido"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {publishForm.foto && (
                  <Image
                    src={publishForm.foto}
                    alt="Vista previa"
                    width={720}
                    height={440}
                    unoptimized
                    className="mt-2 w-full h-32 object-cover rounded-xl"
                  />
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDiscardRecording}
                  className="px-4 py-3 rounded-xl bg-slate-100 text-red-600 font-bold text-xs"
                >
                  Descartar
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="flex-1 py-3 rounded-xl bg-[#FC4C02] hover:bg-[#e34402] text-white font-extrabold text-xs disabled:opacity-60"
                >
                  {publishing ? "Publicando..." : "Publicar en el Feed"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 7: MIS ACTIVIDADES (DESDE TARJETA CLIQUEABLE EN "TÚ")      */}
        {/* ================================================================ */}
        {showMyActivitiesModal && (
          <div className="absolute inset-0 z-50 bg-slate-50 flex flex-col">
            <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900">
                Mis Actividades ({myActivities.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowMyActivitiesModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {myActivities.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-xs text-slate-500">
                  Aún no tenés actividades registradas.
                </div>
              ) : (
                myActivities.map((act) => renderActivityCard(act))
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 8: RESUMEN DE KILÓMETROS (DESDE TARJETA CLIQUEABLE EN "TÚ") */}
        {/* ================================================================ */}
        {showKmSummaryModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-slate-900">
                  Resumen de Kilómetros
                </h3>
                <button
                  type="button"
                  onClick={() => setShowKmSummaryModal(false)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Meta semanal */}
              <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-orange-900">
                    {backendOnline ? "Kilómetros esta semana" : "Objetivo semanal"}
                  </span>
                  <span className="text-[#FC4C02]">
                    {backendOnline
                      ? `${currentUser.kmSemana} km`
                      : `${currentUser.kmSemana} / ${currentUser.objetivoSemanalKm || 50} km`}
                  </span>
                </div>
                {!backendOnline && (
                  <div className="w-full h-2.5 bg-white rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FC4C02] rounded-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (currentUser.kmSemana / (currentUser.objetivoSemanalKm || 50)) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Desglose por deporte */}
              <div className="space-y-2.5">
                {Object.entries(SPORT_META).map(([key, meta]) => {
                  const Icon = meta.icon;
                  const km = Number((myKmBySport[key] || 0).toFixed(2));
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
                          <Icon className="w-4 h-4" style={{ color: meta.color }} />
                        </div>
                        <span className="text-xs font-extrabold text-slate-800">{meta.label}</span>
                      </div>
                      <span className="text-sm font-black text-slate-900">{km} km</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 9: SEGUIDORES / SIGUIENDO (CLIQUEABLES PARA ABRIR PERFIL)  */}
        {/* ================================================================ */}
        {showFollowModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 max-h-[75%] flex flex-col space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-slate-900">Tu Comunidad</h3>
                <button
                  type="button"
                  onClick={() => setShowFollowModal(null)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setShowFollowModal("siguiendo")}
                  className={`py-1.5 text-xs font-bold rounded-lg ${
                    showFollowModal === "siguiendo" ? "bg-white text-[#FC4C02] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Siguiendo ({athletes.filter((a) => a.esSeguido).length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowFollowModal("seguidores")}
                  className={`py-1.5 text-xs font-bold rounded-lg ${
                    showFollowModal === "seguidores" ? "bg-white text-[#FC4C02] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Seguidores ({backendOnline ? followerIds.length : athletes.filter((a) => a.id !== currentUser.id).length})
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2">
                {athletes
                  .filter((a) =>
                    showFollowModal === "siguiendo"
                      ? a.esSeguido
                      : backendOnline
                        ? followerIds.includes(a.id)
                        : a.id !== currentUser.id
                  )
                  .map((ath) => (
                    <div
                      key={ath.id}
                      className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50"
                    >
                      <button
                        type="button"
                        onClick={() => openAthleteProfile(ath.id)}
                        className="flex items-center gap-2.5 text-left"
                      >
                        <div
                          className={`w-10 h-10 rounded-full ${ath.avatarColor} text-white font-black text-xs flex items-center justify-center`}
                        >
                          {getInitials(ath.nombre)}
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">{ath.nombre}</div>
                          <div className="text-[11px] text-slate-500">{ath.ciudad}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(ath.id)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${
                          ath.esSeguido
                            ? "bg-white border border-slate-300 text-slate-700"
                            : "bg-[#FC4C02] text-white"
                        }`}
                      >
                        {ath.esSeguido ? "Siguiendo" : "Seguir"}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 10: EDITAR PERFIL                                          */}
        {/* ================================================================ */}
        {showEditProfileModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 flex items-end">
            <form
              onSubmit={handleSaveProfile}
              className="w-full bg-white rounded-t-3xl p-5 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-slate-900">Editar Perfil</h3>
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                required
                type="text"
                value={editProfileForm.nombre}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, nombre: e.target.value })}
                placeholder="Nombre completo"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
              />
              <input
                type="text"
                value={editProfileForm.ciudad}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, ciudad: e.target.value })}
                placeholder="Ciudad"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
              />
              <textarea
                rows={2}
                value={editProfileForm.bio}
                onChange={(e) => setEditProfileForm({ ...editProfileForm, bio: e.target.value })}
                placeholder="Biografía"
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
              />
              <div>
                <label className="text-[11px] font-bold text-slate-500">
                  {backendOnline
                    ? "Objetivo semanal (no sincronizado)"
                    : "Objetivo semanal (km)"}
                </label>
                <input
                  type="number"
                  min={5}
                  value={editProfileForm.objetivoSemanalKm}
                  onChange={(e) =>
                    setEditProfileForm({
                      ...editProfileForm,
                      objetivoSemanalKm: e.target.value,
                    })
                  }
                  className="w-full mt-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#FC4C02] text-white font-extrabold text-xs"
              >
                Guardar cambios
              </button>
            </form>
          </div>
        )}

        {/* ================================================================ */}
        {/* MODAL 11: LOGIN / REGISTRO FASTAPI + DEMO                        */}
        {/* ================================================================ */}
        {showAuthModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/50 flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {authMode === "login" ? "Iniciar sesión" : "Crear cuenta"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Sincronizá tus actividades con {API_BASE_URL}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                  }}
                  className={`py-2 text-xs font-bold rounded-lg ${
                    authMode === "login" ? "bg-white text-[#FC4C02] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("registro");
                    setAuthError("");
                  }}
                  className={`py-2 text-xs font-bold rounded-lg ${
                    authMode === "registro" ? "bg-white text-[#FC4C02] shadow-sm" : "text-slate-600"
                  }`}
                >
                  Registrarse
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                {authMode === "registro" && (
                  <>
                    <input
                      required
                      type="text"
                      minLength={2}
                      placeholder="Nombre"
                      value={authForm.nombre}
                      onChange={(e) => setAuthForm({ ...authForm, nombre: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                    />
                    <input
                      required
                      type="text"
                      minLength={2}
                      placeholder="Apellido"
                      value={authForm.apellido}
                      onChange={(e) => setAuthForm({ ...authForm, apellido: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                    />
                    <input
                      required
                      type="number"
                      min={13}
                      placeholder="Edad"
                      value={authForm.edad}
                      onChange={(e) => setAuthForm({ ...authForm, edad: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                    />
                    <input
                      type="text"
                      placeholder="Ciudad"
                      value={authForm.ciudad}
                      onChange={(e) => setAuthForm({ ...authForm, ciudad: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                    />
                  </>
                )}
                <input
                  required
                  type="email"
                  placeholder="Correo electrónico"
                  value={authForm.correo}
                  onChange={(e) => setAuthForm({ ...authForm, correo: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Contraseña"
                  value={authForm.contrasena}
                  onChange={(e) => setAuthForm({ ...authForm, contrasena: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#FC4C02]"
                />
                {authError && (
                  <p role="alert" className="text-xs font-semibold text-red-600">
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-[#FC4C02] text-white font-extrabold text-xs"
                >
                  {authLoading
                    ? "Conectando..."
                    : authMode === "login"
                    ? "Ingresar"
                    : "Registrarme"}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setShowAuthModal(false);
                  showToast("Continuando en Modo Demo");
                }}
                className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Continuar rápido en Modo Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}