"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";

export function NotificationsPage({ onBack }: { onBack: () => void }) {
  const [sendingTest, setSendingTest] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const {
    notifications,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    reportError,
  } = useAppState();

  useEffect(() => {
    void refreshNotifications().catch((error: unknown) => {
      reportError(error instanceof Error ? `No se pudieron cargar las notificaciones: ${error.message}` : "No se pudieron cargar las notificaciones.");
    });
  }, [refreshNotifications, reportError]);

  const unread = notifications.some((notice) => !notice.read);

  const sendTestNotification = async () => {
    setSendingTest(true);
    setTestMessage("");
    try {
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") {
        throw new Error("Concede permiso para mostrar notificaciones en el dispositivo.");
      }

      const isAndroid = Capacitor.getPlatform() === "android";
      if (isAndroid) {
        await LocalNotifications.createChannel({
          id: "stravacoins-alerts",
          name: "Avisos de Kino",
          description: "Avisos locales de la aplicación.",
          importance: 4,
        });
      }

      await LocalNotifications.schedule({
        notifications: [{
          id: (Date.now() % 2_147_483_646) + 1,
          title: "Kino",
          body: "Las notificaciones del dispositivo están activas.",
          schedule: { at: new Date(Date.now() + 1500) },
          ...(isAndroid ? { channelId: "stravacoins-alerts" } : {}),
        }],
      });
      setTestMessage("Notificación de prueba programada para este dispositivo.");
    } catch (error) {
      reportError(error instanceof Error ? error.message : "No se pudo programar la notificación de prueba.");
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="page-stack">
      <PageTitle
        title="Notificaciones"
        subtitle="Novedades reales de tu actividad y comunidad."
        onBack={onBack}
        action={unread ? <button type="button" className="button-outline compact" onClick={() => void markAllNotificationsRead().catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudieron actualizar las notificaciones."))}><CheckCheck size={14} /> Marcar leídas</button> : undefined}
      />
      {Capacitor.isNativePlatform() && (
        <section className="dark-card notification-test-panel">
          <p>Comprueba que Android pueda mostrar avisos en la barra del dispositivo.</p>
          <button type="button" className="button-outline compact" disabled={sendingTest} onClick={() => void sendTestNotification()}>
            <Bell size={14} /> {sendingTest ? "Solicitando permiso…" : "Probar notificación del dispositivo"}
          </button>
          {testMessage && <p className="success-message" role="status">{testMessage}</p>}
        </section>
      )}
      {notifications.length === 0 ? <EmptyState title="No hay notificaciones" text="Cuando otra persona interactúe contigo o te escriba, aparecerá aquí." /> : (
        <div className="notification-list">
          {notifications.map((notice) => (
            <button
              type="button"
              className={`notification-row ${notice.read ? "notification-read" : "notification-unread"}`}
              key={notice.id}
              onClick={() => !notice.read && void markNotificationRead(notice.id).catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudo actualizar la notificación."))}
            >
              <div className="notification-icon"><Bell size={17} /></div>
              <div><h3>{notice.title}</h3><p>{notice.body}</p><time>{new Date(notice.createdAt).toLocaleString("es-AR")}</time></div>
              {!notice.read && <ChevronRight size={17} className="muted-icon" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
