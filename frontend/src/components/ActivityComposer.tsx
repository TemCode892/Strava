"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { useAppState } from "../context/AppStateContext";
import { PhotoPicker } from "./PhotoPicker";
import { SPORTS } from "../data/fixtures";
import type { SportId } from "../types/app";

interface ActivityComposerProps {
  mode: "post" | "photo" | "manual";
  onClose: () => void;
  activityDate?: string;
}

export function ActivityComposer({ mode, onClose, activityDate }: ActivityComposerProps) {
  const { saveActivity, reportError } = useAppState();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sport, setSport] = useState<SportId>("correr");
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      reportError("Elige una imagen JPEG, PNG o WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reportError("La foto no puede superar los 10 MB.");
      return;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const distanceKm = Number(distance);
    const durationSeconds = Number(duration) * 60;
    if (!Number.isFinite(distanceKm) || distanceKm <= 0 || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      reportError("Indica una distancia y duración reales mayores a cero.");
      return;
    }
    if (distanceKm / (durationSeconds / 3600) > 120) {
      reportError("La velocidad indicada no es plausible. Revisa distancia y duración.");
      return;
    }
    setBusy(true);
    try {
      await saveActivity({
        title: title.trim() || (mode === "post" ? "Actividad compartida" : "Actividad manual"),
        description: description.trim(),
        sport,
        distanceKm,
        durationSeconds,
        route: [],
        source: "registro_manual",
        activityDate,
        photo,
      });
      onClose();
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo guardar la actividad.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section className="bottom-sheet composer-sheet" role="dialog" aria-modal="true" aria-labelledby="composer-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-top"><div className="sheet-handle" /><button className="icon-button" type="button" aria-label="Cerrar" onClick={onClose}><X size={19} /></button></div>
        <p className="eyebrow">{mode === "manual" ? "REGISTRO MANUAL" : mode === "photo" ? "COMPARTIR FOTO" : "PUBLICAR ACTIVIDAD"}</p>
        <h2 id="composer-title">Registra una actividad real</h2>
        {activityDate && <p className="subtle-copy">Fecha seleccionada: {new Date(`${activityDate}T12:00:00`).toLocaleDateString("es-AR")}</p>}
        <p className="subtle-copy">La distancia manual se valida por velocidad antes de acreditar KinoCoins.</p>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>Deporte<select value={sport} onChange={(event) => setSport(event.target.value as SportId)}>{SPORTS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
          <label>Nombre<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Caminata por la costanera" /></label>
          <label>Descripción<textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <div className="form-grid"><label>Distancia (km)<input required type="number" min="0.01" step="0.01" value={distance} onChange={(event) => setDistance(event.target.value)} /></label><label>Duración (minutos)<input required type="number" min="1" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} /></label></div>
          <PhotoPicker label={photo ? photo.name : "Agregar foto (opcional)"} onSelect={choosePhoto} onError={reportError} />
          {photoPreview && <img className="activity-photo-preview" src={photoPreview} alt="Vista previa de la foto de la actividad" />}
          {photo && <div className="photo-preview"><ImagePlus size={15} /><span>{photo.name} · {(photo.size / 1024 / 1024).toFixed(1)} MB</span></div>}
          <button type="submit" className="button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar actividad"}</button>
        </form>
      </section>
    </div>
  );
}
