"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageTitle } from "../components/Ui";
import { ActivityComposer } from "../components/ActivityComposer";
import { ActivityRoutePreview } from "../components/ActivityRoutePreview";
import { useAppState } from "../context/AppStateContext";

const weekDays = ["L", "M", "X", "J", "V", "S", "D"];

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function CalendarPage({ onBack }: { onBack: () => void }) {
  const { ownActivities } = useAppState();
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth());
  const [year, setYear] = useState(today.getFullYear());
  const [selectedDate, setSelectedDate] = useState<string | null>(() => dateKey(today));
  const [composerOpen, setComposerOpen] = useState(false);
  const monthLabel = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
  const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dayActivities = useMemo(() => {
    const map = new Map<string, typeof ownActivities>();
    ownActivities.forEach((activity) => {
      const day = dateKey(new Date(activity.fecha));
      map.set(day, [...(map.get(day) || []), activity]);
    });
    return map;
  }, [ownActivities]);
  const keyForDay = (day: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const moveMonth = (amount: number) => {
    const next = new Date(year, month + amount, 1);
    setMonth(next.getMonth());
    setYear(next.getFullYear());
    setSelectedDate(null);
  };
  const selectedActivities = selectedDate ? dayActivities.get(selectedDate) || [] : [];

  return (
    <div className="page-stack">
      <PageTitle title="Calendario" subtitle="Consulta tu actividad por día." onBack={onBack} />
      <section className="dark-card calendar-card">
        <div className="calendar-heading"><button type="button" className="icon-button" aria-label="Mes anterior" onClick={() => moveMonth(-1)}><ChevronLeft /></button><h2>{monthLabel}</h2><button type="button" className="icon-button" aria-label="Mes siguiente" onClick={() => moveMonth(1)}><ChevronRight /></button></div>
        <div className="calendar-grid calendar-weekdays">{weekDays.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid">
          {Array.from({ length: firstOffset }, (_, index) => <span className="calendar-blank" key={`blank-${index}`} />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const key = keyForDay(day);
            const active = dayActivities.has(key);
            const future = key > dateKey(today);
            return <button type="button" key={key} className={`calendar-day ${active ? "has-activity" : ""} ${future ? "planned-day" : ""} ${selectedDate === key ? "selected" : ""}`} onClick={() => setSelectedDate(key)}>{day}{active && <i />}</button>;
          })}
        </div>
        <label className="calendar-year">Ir al año<select value={year} onChange={(event) => { setYear(Number(event.target.value)); setSelectedDate(null); }}>{Array.from({ length: 31 }, (_, index) => today.getFullYear() - 20 + index).map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
      </section>
      {selectedDate && (
        <section>
          <h2 className="section-heading calendar-selected-heading">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
          {selectedActivities.length === 0 ? (
            <div className="dark-card calendar-empty-day">
              <div><h3>Sin actividad este día</h3><p>{selectedDate > dateKey(today) ? "Planifica una actividad para esta fecha." : "Registra una actividad y aparecerá aquí."}</p></div>
              <button type="button" className="calendar-add-button" aria-label="Agregar actividad para este día" onClick={() => setComposerOpen(true)}>+</button>
            </div>
          ) : selectedActivities.map((activity) => (
            <article className="dark-card own-activity-row" key={activity.id}>
              <strong>{activity.titulo} {activity.fecha.slice(0, 10) > dateKey(today) && <span className="planned-badge">Planificado</span>}</strong>
              <span>{activity.deporte} · {activity.distanciaKm.toFixed(2)} km</span>
              <b>{Math.floor(activity.duracionSeg / 60)} min</b>
              <ActivityRoutePreview activity={activity} />
            </article>
          ))}
        </section>
      )}
      {composerOpen && selectedDate && <ActivityComposer mode="manual" activityDate={selectedDate} onClose={() => setComposerOpen(false)} />}
    </div>
  );
}
