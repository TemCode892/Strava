"use client";

import { useEffect } from "react";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";

export function NotificationsPage({ onBack }: { onBack: () => void }) {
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

  return (
    <div className="page-stack">
      <PageTitle
        title="Notificaciones"
        subtitle="Novedades reales de tu actividad y comunidad."
        onBack={onBack}
        action={unread ? <button type="button" className="button-outline compact" onClick={() => void markAllNotificationsRead().catch((error: unknown) => reportError(error instanceof Error ? error.message : "No se pudieron actualizar las notificaciones."))}><CheckCheck size={14} /> Marcar leídas</button> : undefined}
      />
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
