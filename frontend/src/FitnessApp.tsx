"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Activity, X } from "lucide-react";
import { ActivityComposer } from "./components/ActivityComposer";
import { AppShell } from "./components/AppShell";
import { useAppState } from "./context/AppStateContext";
import { AuthPage } from "./screens/AuthPage";
import { CalendarPage } from "./screens/CalendarPage";
import { EquipmentPage } from "./screens/EquipmentPage";
import { EventsPage, GroupsPage } from "./screens/GroupsPage";
import { HomePage } from "./screens/HomePage";
import { MapsPage } from "./screens/MapsPage";
import { MessagesPage } from "./screens/MessagesPage";
import { NotificationsPage } from "./screens/NotificationsPage";
import { ProfilePage } from "./screens/ProfilePage";
import { PremiumPage } from "./screens/PremiumPage";
import { PublicAthletePage } from "./screens/PublicAthletePage";
import { RecordPage } from "./screens/RecordPage";
import { RewardsPage } from "./screens/RewardsPage";
import { SearchPage } from "./screens/SearchPage";
import { SegmentsPage } from "./screens/SegmentsPage";
import { StatisticsPage } from "./screens/StatisticsPage";
import { TrophiesPage } from "./screens/TrophiesPage";
import { MAIN_TABS, type AppRoute, type MainTab, type ScreenId } from "./types/app";

function routeFromLocation(): AppRoute {
  const query = new URLSearchParams(window.location.search);
  const athleteId = Number(query.get("atleta"));
  const publicAthleteId = Number.isSafeInteger(athleteId) && athleteId > 0 ? athleteId : undefined;
  const requested = query.get("vista");
  const screen = MAIN_TABS.includes(requested as MainTab) || [
    "buscar", "notificaciones", "mensajes", "calendario", "estadisticas",
    "equipamiento", "trofeos", "recompensas", "eventos", "segmentos", "premium",
  ].includes(requested || "")
    ? requested as ScreenId
    : "inicio";
  return { screen, publicAthleteId };
}

function isMainTab(screen: ScreenId): screen is MainTab {
  return (MAIN_TABS as readonly string[]).includes(screen);
}

export function FitnessApp() {
  const {
    authReady,
    authenticated,
    loading,
    profile,
    wallet,
    error,
    clearError,
  } = useAppState();
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window === "undefined" ? { screen: "inicio" } : routeFromLocation(),
  );
  const [activeTab, setActiveTab] = useState<MainTab>(() =>
    isMainTab(route.screen) ? route.screen : "inicio",
  );
  const [composerMode, setComposerMode] = useState<"post" | "photo" | "manual" | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const current = routeFromLocation();
      setRoute(current);
      if (isMainTab(current.screen)) setActiveTab(current.screen);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((screen: ScreenId) => {
    const url = screen === "inicio" ? "/" : `/?vista=${encodeURIComponent(screen)}`;
    window.history.pushState({ screen }, "", url);
    setRoute({ screen });
    if (isMainTab(screen)) setActiveTab(screen);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const goBack = useCallback(() => {
    if (window.history.length > 1) window.history.back();
    else navigate(activeTab);
  }, [activeTab, navigate]);

  const selectTab = (tab: MainTab) => {
    setActiveTab(tab);
    navigate(tab);
  };

  if (!authReady || (loading && !profile)) {
    if (route.publicAthleteId) return <PublicAthletePage athleteId={route.publicAthleteId} />;
    return <main className="loading-screen"><Activity className="loading-mark" size={30} /><p>Cargando tu cuenta…</p></main>;
  }
  if (route.publicAthleteId) return <PublicAthletePage athleteId={route.publicAthleteId} />;
  if (!authenticated || !profile) return <AuthPage />;

  let page: ReactNode;
  switch (route.screen) {
    case "inicio": page = <HomePage navigate={navigate} onRecord={() => navigate("registrar")} />; break;
    case "mapas": page = <MapsPage />; break;
    case "registrar": page = <RecordPage onOpenMaps={() => navigate("mapas")} />; break;
    case "grupos": page = <GroupsPage />; break;
    case "tu": page = <ProfilePage navigate={navigate} />; break;
    case "buscar": page = <SearchPage onBack={goBack} navigate={navigate} />; break;
    case "notificaciones": page = <NotificationsPage onBack={goBack} />; break;
    case "mensajes": page = <MessagesPage onBack={goBack} onSearch={() => navigate("buscar")} />; break;
    case "calendario": page = <CalendarPage onBack={goBack} />; break;
    case "estadisticas": page = <StatisticsPage onBack={goBack} />; break;
    case "equipamiento": page = <EquipmentPage onBack={goBack} />; break;
    case "trofeos": page = <TrophiesPage onBack={goBack} />; break;
    case "recompensas": page = <RewardsPage onBack={goBack} />; break;
    case "premium": page = <PremiumPage onBack={goBack} />; break;
    case "eventos": page = <EventsPage onBack={goBack} />; break;
    case "segmentos": page = <SegmentsPage onBack={goBack} />; break;
    case "chat": page = <MessagesPage onBack={goBack} onSearch={() => navigate("buscar")} />; break;
    default: page = <HomePage navigate={navigate} onRecord={() => navigate("registrar")} />;
  }

  return (
    <AppShell activeTab={activeTab} balance={wallet.saldo_disponible} onNavigate={navigate} onSelectTab={selectTab} onCreate={setComposerMode}>
      {error && <div className="global-error" role="alert"><span>{error}</span><button type="button" onClick={clearError} aria-label="Cerrar aviso"><X size={16} /></button></div>}
      {page}
      {composerMode && <ActivityComposer mode={composerMode} onClose={() => setComposerMode(null)} />}
    </AppShell>
  );
}
