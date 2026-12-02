"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Send, UserRound } from "lucide-react";
import { EmptyState, PageTitle } from "../components/Ui";
import { useAppState } from "../context/AppStateContext";
import type { ChatContact, ChatMessage } from "../types/app";

export function MessagesPage({
  onBack,
  onSearch,
  onOpenAthlete,
}: {
  onBack: () => void;
  onSearch: () => void;
  onOpenAthlete: (athleteId: number) => void;
}) {
  const {
    profile,
    athletes,
    followedIds,
    conversations,
    loadMessages,
    refreshConversations,
    sendMessage,
    reportError,
  } = useAppState();
  const contacts = useMemo<ChatContact[]>(() => {
    const byId = new Map<number, ChatContact>();
    for (const athlete of athletes) {
      if (followedIds.includes(athlete.id)) {
        byId.set(athlete.id, {
          id: athlete.id,
          name: `${athlete.nombre} ${athlete.apellido}`.trim(),
          lastMessage: "Inicia una conversación",
          sentAt: "",
        });
      }
    }
    for (const conversation of conversations) {
      byId.set(conversation.id, conversation);
    }
    return [...byId.values()].sort((first, second) =>
      Date.parse(second.sentAt || "") - Date.parse(first.sentAt || ""),
    );
  }, [athletes, conversations, followedIds]);
  const [selected, setSelected] = useState<ChatContact | null>(null);
  const [draft, setDraft] = useState("");
  const [activeMessages, setActiveMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    let reportedFailure = false;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const [messages] = await Promise.all([
          selected ? loadMessages(selected.id) : Promise.resolve([]),
          refreshConversations(),
        ]);
        if (active && selected) setActiveMessages(messages);
        reportedFailure = false;
      } catch (error) {
        if (!reportedFailure) {
          reportError(error instanceof Error ? `No se pudieron sincronizar los mensajes: ${error.message}` : "No se pudieron sincronizar los mensajes.");
          reportedFailure = true;
        }
      } finally {
        if (active) timer = window.setTimeout(() => void poll(), 4000);
      }
    };

    void poll();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [loadMessages, refreshConversations, reportError, selected]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !draft.trim() || busy) return;
    setBusy(true);
    try {
      const saved = await sendMessage(selected.id, draft.trim());
      setActiveMessages((current) => [...current.filter((item) => item.id !== saved.id), saved]);
      setDraft("");
    } catch (error) {
      reportError(error instanceof Error ? `No se pudo enviar el mensaje: ${error.message}` : "No se pudo enviar el mensaje.");
    } finally {
      setBusy(false);
    }
  };

  const openConversation = (contact: ChatContact) => {
    setActiveMessages([]);
    setSelected(contact);
  };

  return (
    <div className="page-stack">
      <PageTitle
        title={selected?.name || "Mensajes"}
        subtitle={selected ? "Conversación sincronizada" : "Contactos y conversaciones"}
        onBack={selected ? () => setSelected(null) : onBack}
        action={selected ? <button type="button" className="button-outline compact" onClick={() => onOpenAthlete(selected.id)}><UserRound size={14} /> Perfil</button> : undefined}
      />
      {selected ? (
        <section className="chat-panel">
          <div className="chat-local-note">Los mensajes se guardan en tu cuenta y se sincronizan entre dispositivos.</div>
          <div className="chat-messages" aria-live="polite">
            {activeMessages.length === 0 && <p className="chat-empty">Todavía no hay mensajes. Saluda a {selected.name.split(" ")[0]}.</p>}
            {activeMessages.map((message) => (
              <div className={`chat-bubble ${message.senderId === profile?.id ? "mine" : ""}`} key={message.id}>
                <p>{message.text}</p><time>{new Date(message.createdAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</time>
              </div>
            ))}
          </div>
          <form className="chat-form" onSubmit={(event) => void send(event)}>
            <label className="sr-only" htmlFor="chat-draft">Escribe un mensaje</label>
            <input id="chat-draft" maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escribe un mensaje..." />
            <button type="submit" className="button-primary" disabled={!draft.trim() || busy} aria-label="Enviar mensaje"><Send size={17} /></button>
          </form>
        </section>
      ) : contacts.length === 0 ? (
        <EmptyState title="Aún no tienes conversaciones" text="Sigue a otras personas para iniciar una conversación. Los mensajes aparecerán aquí en todos tus dispositivos." action="Buscar personas" onAction={onSearch} />
      ) : (
        <div className="page-stack compact-stack">
          {contacts.map((contact) => {
            const conversation = conversations.find((item) => item.id === contact.id);
            return (
              <article className="dark-card contact-row" key={contact.id}>
                <button type="button" className="person-info-button" onClick={() => onOpenAthlete(contact.id)}>
                  <div className="avatar">{contact.name.slice(0, 1)}</div>
                  <span className="person-copy"><strong>{contact.name}</strong><span>{contact.lastMessage}</span></span>
                </button>
                {conversation?.unreadCount ? <span className="message-unread-count">{conversation.unreadCount}</span> : null}
                {contact.sentAt && <time>{new Date(contact.sentAt).toLocaleDateString("es-AR")}</time>}
                <button type="button" className="button-outline compact" onClick={() => openConversation(contact)}>Mensaje</button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
