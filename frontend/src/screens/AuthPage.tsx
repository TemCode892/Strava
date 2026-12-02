"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { useAppState } from "../context/AppStateContext";
import { getApiBaseUrl, saveApiBaseUrl } from "../lib/api";

export function AuthPage() {
  const { signIn, signUp, error, clearError } = useAppState();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [serverConfigError, setServerConfigError] = useState("");
  const [serverConfigSaved, setServerConfigSaved] = useState(false);
  const nativePlatform = Capacitor.isNativePlatform();
  const apiConfigured = Boolean(getApiBaseUrl());
  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    correo: "",
    contrasena: "",
    edad: "",
    ciudad: "",
  });

  const switchMode = (next: "login" | "register") => {
    setMode(next);
    setFormError("");
    clearError();
  };

  const saveServerConnection = () => {
    try {
      const savedUrl = saveApiBaseUrl(serverUrl);
      setServerUrl(savedUrl);
      setServerConfigError("");
      setServerConfigSaved(true);
    } catch (saveError) {
      setServerConfigSaved(false);
      setServerConfigError(saveError instanceof Error ? saveError.message : "No se pudo guardar la URL del servidor.");
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (nativePlatform && !apiConfigured) {
      setFormError("Configura primero la URL HTTPS del servidor.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      if (mode === "register") {
        await signUp({
          nombre: form.nombre.trim(),
          apellido: form.apellido.trim(),
          correo: form.correo.trim(),
          contrasena: form.contrasena,
          edad: Number(form.edad),
          ciudad: form.ciudad.trim(),
        });
      } else {
        await signIn(form.correo.trim(), form.contrasena);
      }
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "No se pudo completar el acceso.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-brand"><span className="auth-brand-mark" aria-hidden="true" /><span>KINO</span></div>
      <section className="auth-card">
        <p className="eyebrow">MUÉVETE A TU MANERA</p>
        <h1>{mode === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta"}</h1>
        <p className="auth-intro">
          {mode === "login"
            ? "Inicia sesión para ver tu actividad y conectar con tu comunidad."
            : "Empieza con tu perfil vacío. Tus estadísticas crecerán con tus actividades."}
        </p>

        {nativePlatform && (
          <section className="server-config-card">
            <h2>Conectar con el servidor</h2>
            <p>Usa la misma URL HTTPS en todos tus dispositivos para compartir las cuentas y los datos.</p>
            <label>URL HTTPS del servidor
              <input
                type="url"
                required
                inputMode="url"
                placeholder="https://tu-servicio.onrender.com"
                value={serverUrl}
                onChange={(event) => {
                  setServerUrl(event.target.value);
                  setServerConfigSaved(false);
                  setServerConfigError("");
                }}
              />
            </label>
            <button type="button" className="button-outline compact" onClick={saveServerConnection}>Guardar conexión</button>
            {serverConfigError && <p className="form-error" role="alert">{serverConfigError}</p>}
            {serverConfigSaved && <p className="server-config-success">Servidor guardado para este dispositivo.</p>}
          </section>
        )}

        <div className="auth-tabs" role="tablist" aria-label="Acceso">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "selected" : ""} onClick={() => switchMode("login")}>Iniciar sesión</button>
          <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "selected" : ""} onClick={() => switchMode("register")}>Registrarse</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {mode === "register" && (
            <div className="form-grid">
              <label>Nombre<input required minLength={2} autoComplete="given-name" value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} /></label>
              <label>Apellido<input required minLength={2} autoComplete="family-name" value={form.apellido} onChange={(event) => setForm({ ...form, apellido: event.target.value })} /></label>
            </div>
          )}
          <label>Correo electrónico<input required type="email" autoComplete="email" value={form.correo} onChange={(event) => setForm({ ...form, correo: event.target.value })} /></label>
          <label>Contraseña<input required type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.contrasena} onChange={(event) => setForm({ ...form, contrasena: event.target.value })} /></label>
          {mode === "register" && (
            <div className="form-grid">
              <label>Edad<input required type="number" min={13} max={120} value={form.edad} onChange={(event) => setForm({ ...form, edad: event.target.value })} /></label>
              <label>Ciudad <span className="optional-label">Opcional</span><input autoComplete="address-level2" value={form.ciudad} onChange={(event) => setForm({ ...form, ciudad: event.target.value })} /></label>
            </div>
          )}
          {(formError || error) && <p className="form-error" role="alert">{formError || error}</p>}
          <button className="button-primary auth-submit" type="submit" disabled={busy || (nativePlatform && !apiConfigured)}>
            {busy ? <LoaderCircle className="spin" size={18} /> : <>{mode === "login" ? "Iniciar sesión" : "Crear cuenta"} <ArrowRight size={17} /></>}
          </button>
        </form>

        {mode === "login" && (
          <p className="auth-switch">
            ¿Primera vez aquí?{" "}
            <button type="button" onClick={() => switchMode("register")}>Crea una cuenta</button>
          </p>
        )}
        {mode === "register" && <p className="auth-footnote">Al crear tu cuenta, actividades, kilómetros, seguidores y saldo comienzan en cero.</p>}
      </section>
      <p className="auth-legal">Kino · Actividad, comunidad y retos</p>
    </main>
  );
}
