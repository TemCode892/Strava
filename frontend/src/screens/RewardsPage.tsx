"use client";

import { useMemo, useState } from "react";
import { Coins, ExternalLink, MapPin, Search, ShieldCheck, Ticket } from "lucide-react";
import { useRouter } from "next/navigation";
import { EmptyState, PageTitle, SectionTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import { COIN_BENEFIT_BRANDS, COIN_BENEFIT_CATEGORIES, type CoinBenefitCategory } from "../data/coin-benefits";
import type { Redemption, Reward } from "../types/app";

type RewardCategory = "Locales" | "Premios" | "Online" | "Entradas" | "Servicios" | "Experiencias";
const categories: RewardCategory[] = ["Locales", "Premios", "Online", "Entradas", "Servicios", "Experiencias"];
const sampleRewards: Reward[] = [
  { id: -1, comercioId: -1, comercio: "Café de Barrio", titulo: "Café de filtro", descripcion: "Una bebida caliente en locales adheridos.", categoria: "Locales", costo: 10, latitud: null, longitud: null, esMock: true },
  { id: -2, comercioId: -2, comercio: "Club Activo", titulo: "Clase de movilidad", descripcion: "Una clase de recuperación para deportistas.", categoria: "Servicios", costo: 20, latitud: null, longitud: null, esMock: true },
  { id: -3, comercioId: -3, comercio: "Cine Local", titulo: "Entrada de cine", descripcion: "Beneficio de muestra. No disponible para canje.", categoria: "Entradas", costo: 35, latitud: null, longitud: null, esMock: true },
];

function getLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Este dispositivo no ofrece geolocalización."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => reject(new Error(`No se pudo validar la ubicación: ${error.message}`)),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

export function RewardsPage({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const { wallet, rewards, redemptions, redeem, reportError } = useAppState();
  const [category, setCategory] = useState<RewardCategory>("Locales");
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"Recomendados" | "Menor costo" | "Mayor costo">("Recomendados");
  const [sortDraft, setSortDraft] = useState(sortBy);
  const [ticket, setTicket] = useState<Redemption | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [brandCategory, setBrandCategory] = useState<CoinBenefitCategory>("Ropa");
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [mapLocation, setMapLocation] = useState("");
  const [showBrandMap, setShowBrandMap] = useState(false);
  const selectedBrand = COIN_BENEFIT_BRANDS.find((brand) => brand.id === selectedBrandId) || null;
  const catalog = rewards.length ? rewards : sampleRewards;
  const filtered = useMemo(() => {
    const categoryMatches = catalog.filter((reward) =>
      category === "Locales"
        ? reward.categoria.toLocaleLowerCase().includes("cafe") || reward.categoria.toLocaleLowerCase().includes("gastr")
        : reward.categoria.toLocaleLowerCase().includes(category.toLocaleLowerCase()),
    );
    return [...categoryMatches].sort((a, b) => sortBy === "Menor costo" ? a.costo - b.costo : sortBy === "Mayor costo" ? b.costo - a.costo : a.comercio.localeCompare(b.comercio));
  }, [catalog, category, sortBy]);

  const handleRedeem = async (reward: Reward) => {
    if (reward.esMock) return;
    setBusyId(reward.id);
    try {
      const location = await getLocation();
      const result = await redeem(reward, location.latitude, location.longitude);
      setTicket(result);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo completar el canje.");
    } finally {
      setBusyId(null);
    }
  };

  if (selectedBrand) {
    const location = mapLocation.trim() || "Argentina";
    const mapQuery = `${selectedBrand.locationQuery || `${selectedBrand.name} ${selectedBrand.category} tiendas`} ${location}`;
    const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`;
    const mapSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
    const websiteUrl = selectedBrand.website
      || `https://www.google.com/search?q=${encodeURIComponent(`${selectedBrand.name} ${selectedBrand.category} Argentina sitio oficial`)}`;
    return (
      <div className="page-stack">
        <PageTitle title={selectedBrand.name} subtitle={selectedBrand.category} onBack={() => { setSelectedBrandId(null); setShowBrandMap(false); }} />
        <section className="dark-card brand-detail-card">
          <div className="brand-detail-mark">{selectedBrand.name.slice(0, 1)}</div>
          <h2>{selectedBrand.name}</h2>
          <p>Explora productos y busca sedes o tiendas que trabajen con esta marca.</p>
          <a className="button-primary brand-website-link" href={websiteUrl} target="_blank" rel="noopener noreferrer">
            {selectedBrand.website ? "Ver página web" : "Buscar página de la marca"} <ExternalLink size={15} />
          </a>
        </section>
        <section className="dark-card brand-location-card">
          <SectionTitle>Ubicaciones</SectionTitle>
          <label className="search-field"><Search size={16} /><span className="sr-only">Ciudad o zona para buscar tiendas</span><input value={mapLocation} onChange={(event) => setMapLocation(event.target.value)} placeholder="Ciudad o zona (opcional)" /></label>
          <button type="button" className="button-outline brand-map-button" onClick={() => setShowBrandMap(true)}><MapPin size={15} /> Ver sedes y tiendas en el mapa</button>
          {showBrandMap && (
            <div className="brand-map-wrap">
              <iframe title={`Mapa de ubicaciones de ${selectedBrand.name}`} src={mapUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              <a className="text-action" href={mapSearchUrl} target="_blank" rel="noopener noreferrer">Abrir resultados en Google Maps <ExternalLink size={13} /></a>
              <small>Las ubicaciones se consultan en Google Maps. Confirma con cada local la disponibilidad de productos.</small>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageTitle title="StravaCoins" subtitle="Recompensas y comercios adheridos." onBack={onBack} />
      <section className="wallet-card">
        <div className="wallet-card-heading"><span><Coins size={19} /> BILLETERA</span><strong>{wallet.saldo_disponible} <small>SC</small></strong></div>
        <p>Créditos de consumo de la aplicación; no son criptomoneda ni efectivo.</p>
        <div className="wallet-progress"><span style={{ width: `${Math.min(100, ((wallet.saldo_disponible % 1) * 100))}%` }} /></div>
        <small>1 StravaCoin cada 5 km válidos · sin tope diario</small>
      </section>
      <section>
        <SectionTitle>Beneficios por marca</SectionTitle>
        <p className="subtle-copy">Explora marcas, sus productos y tiendas cercanas.</p>
        <div className="chip-row">
          {COIN_BENEFIT_CATEGORIES.map((item) => <button type="button" className={`filter-chip ${brandCategory === item ? "selected" : ""}`} key={item} onClick={() => setBrandCategory(item)}>{item}</button>)}
        </div>
        <div className="brand-benefit-list">
          {COIN_BENEFIT_BRANDS.filter((brand) => brand.category === brandCategory).map((brand) => (
            <button type="button" className="dark-card brand-benefit-card" key={brand.id} onClick={() => { setSelectedBrandId(brand.id); setMapLocation(""); setShowBrandMap(false); }}>
              <span className="brand-benefit-mark">{brand.name.slice(0, 1)}</span>
              <span><strong>{brand.name}</strong><small>{brand.category}</small></span>
              <span className="brand-benefit-arrow">›</span>
            </button>
          ))}
        </div>
        <p className="muted-panel">Los descuentos y canjes dependen de cada marca y todavía no se procesan desde la aplicación.</p>
      </section>
      <div className="chip-row">
        {categories.map((item) => <button type="button" className={`filter-chip ${category === item ? "selected" : ""}`} key={item} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <div className="section-title-row"><div><h2>Beneficios disponibles</h2><p className="subtle-copy">{rewards.length ? "Catálogo conectado al backend" : "Ejemplos visuales; no disponibles para canje"}</p></div><button type="button" className="button-outline compact" onClick={() => { setSortDraft(sortBy); setFilterOpen(true); }}>Filtros</button></div>
      {filtered.length === 0 ? <EmptyState title="No hay recompensas en esta categoría" text="Revisa otra categoría o vuelve más adelante." /> : (
        <div className="page-stack compact-stack">
          {filtered.map((reward) => (
            <article className="dark-card reward-card" key={`${reward.comercioId}-${reward.id}`}>
              <div className="reward-logo">{reward.comercio.slice(0, 1)}</div>
              <div className="reward-copy"><span className="eyebrow">{reward.comercio} {reward.esMock && "· MUESTRA"}</span><h3>{reward.titulo}</h3><p>{reward.descripcion}</p><span className="reward-cost"><Coins size={15} /> {reward.costo} StravaCoins</span></div>
              <button type="button" className="button-primary compact" disabled={reward.esMock || wallet.saldo_disponible < reward.costo || !wallet.puede_canjear_hoy || busyId === reward.id} onClick={() => void handleRedeem(reward)}>{reward.esMock ? "Muestra" : busyId === reward.id ? "Validando…" : wallet.saldo_disponible >= reward.costo ? "Canjear" : "Saldo insuficiente"}</button>
            </article>
          ))}
        </div>
      )}
      <section className="dark-card reward-rules">
        <SectionTitle>Reglas de uso</SectionTitle>
        <p><ShieldCheck size={15} /> El canje se valida en vivo por ubicación; una captura de pantalla no es válida.</p>
        <p>• Máximo un canje general por día.</p><p>• Repite en el mismo comercio cada 15 días.</p><p>• Los cupos diarios se renuevan al día siguiente.</p><p>• Las monedas tienen una vigencia de 60 días.</p>
      </section>
      <section className="dark-card reward-rules">
        <SectionTitle>Origen y validación</SectionTitle>
        <p>Se consideran actividades multideporte registradas. El servidor valida distancia y velocidad para reducir registros no plausibles.</p>
        <div className="chip-row"><span className="filter-chip">Apple Health</span><span className="filter-chip">Health Connect</span><span className="filter-chip">Garmin</span><span className="filter-chip">Actividad GPS</span></div>
      </section>
      <section>
        <SectionTitle>Mis movimientos</SectionTitle>
        {redemptions.length === 0 ? <div className="muted-panel"><Ticket size={17} /> Aún no tienes canjes registrados.</div> : redemptions.map((item) => <article key={item.id} className="dark-card movement-row"><span><MapPin size={15} /> {item.comercio}</span><strong>−{item.costo} SC</strong><small>{item.recompensa} · {new Date(item.fecha).toLocaleDateString("es-AR")}</small></article>)}
      </section>
      <section className="trial-card"><h3>Ranking semanal</h3><p>Los desafíos y rankings aparecen en Grupos.</p><button type="button" className="text-action" onClick={() => router.push("/?vista=grupos")}>Ver retos →</button></section>

      {filterOpen && <div className="sheet-backdrop" role="presentation" onClick={() => setFilterOpen(false)}><section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="reward-filter-title" onClick={(event) => event.stopPropagation()}><div className="sheet-handle" /><h2 id="reward-filter-title">Filtrar recompensas</h2><label>Ordenar por<select value={sortDraft} onChange={(event) => setSortDraft(event.target.value as typeof sortBy)}><option>Recomendados</option><option>Menor costo</option><option>Mayor costo</option></select></label><div className="sheet-actions"><button type="button" className="button-outline" onClick={() => setSortDraft("Recomendados")}>Limpiar filtros</button><button type="button" className="button-primary" onClick={() => { setSortBy(sortDraft); setFilterOpen(false); }}>Aplicar</button></div></section></div>}

      {ticket && <div className="sheet-backdrop" role="presentation" onClick={() => setTicket(null)}><section className="bottom-sheet ticket-sheet" role="dialog" aria-modal="true" aria-labelledby="ticket-title" onClick={(event) => event.stopPropagation()}><div className="sheet-handle" /><h2 id="ticket-title">Canje presencial</h2><p>{ticket.comercio} · {ticket.recompensa}</p><div className="ticket-code">{ticket.codigo}</div><p>Muéstralo en el local antes de que venza. No compartas una captura.</p><small>Vence: {new Date(ticket.expira).toLocaleString("es-AR")}</small><button type="button" className="button-primary" onClick={() => setTicket(null)}>Cerrar</button></section></div>}
    </div>
  );
}
