"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import {
  Bell,
  Coins,
  Home,
  Map,
  MessageCircle,
  Plus,
  Search,
  UserRound,
  Users,
  Play,
  X,
} from "lucide-react";
import type { MainTab, ScreenId } from "../types/app";

const navigation: { id: MainTab; label: string; icon: typeof Home }[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "mapas", label: "Mapas", icon: Map },
  { id: "registrar", label: "Registrar", icon: Play },
  { id: "grupos", label: "Grupos", icon: Users },
  { id: "tu", label: "Tú", icon: UserRound },
];

interface AppShellProps {
  activeTab: MainTab;
  balance: number;
  children: ReactNode;
  onNavigate: (screen: ScreenId) => void;
  onSelectTab: (tab: MainTab) => void;
  onCreate: (kind: "post" | "photo" | "manual") => void;
}

export function AppShell({
  activeTab,
  balance,
  children,
  onNavigate,
  onSelectTab,
  onCreate,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-frame">
      <header className="app-header">
        <button className="brand-wordmark" type="button" onClick={() => onSelectTab("inicio")}>
          STRAVA
        </button>
        <button
          className="coin-pill"
          type="button"
          onClick={() => onNavigate("recompensas")}
          aria-label={`Saldo de StravaCoins: ${balance}`}
        >
          <Coins size={16} />
          <span>{balance}</span>
        </button>
        <div className="header-actions">
          <button type="button" className="icon-button" aria-label="Crear" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={20} /> : <Plus size={20} />}
          </button>
          <button type="button" className="icon-button" aria-label="Mensajes" onClick={() => onNavigate("mensajes")}>
            <MessageCircle size={19} />
          </button>
          <button type="button" className="icon-button" aria-label="Buscar" onClick={() => onNavigate("buscar")}>
            <Search size={20} />
          </button>
          <button type="button" className="icon-button" aria-label="Notificaciones" onClick={() => onNavigate("notificaciones")}>
            <Bell size={19} />
          </button>
        </div>
      </header>

      {menuOpen && (
        <>
          <button className="menu-scrim" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />
          <div className="create-menu" role="menu">
            {[
              { kind: "post" as const, label: "Publicar" },
              { kind: "photo" as const, label: "Foto" },
              { kind: "manual" as const, label: "Actividad manual" },
            ].map((item) => (
              <button
                type="button"
                role="menuitem"
                key={item.kind}
                onClick={() => {
                  setMenuOpen(false);
                  onCreate(item.kind);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}

      <main className="app-main">{children}</main>

      <nav className="bottom-nav" aria-label="Navegación principal">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={`bottom-nav-item ${activeTab === id ? "is-active" : ""}`}
            onClick={() => onSelectTab(id)}
            aria-current={activeTab === id ? "page" : undefined}
          >
            <Icon size={20} strokeWidth={activeTab === id ? 2.6 : 1.8} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
