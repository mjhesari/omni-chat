"use client";
import { useI18n } from "@/lib/i18n";

import { useRouter } from "next/navigation";
import { MessageSquare, Pin } from "lucide-react";
import { useChat } from "./chat-provider";
import { sortConversations } from "@/lib/workspace-utils";

export function ConversationList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();

  const { conversations, active, selectConversation } = useChat();
  const router = useRouter();
  const recent = sortConversations(
    conversations.filter(
      (conversation) =>
        !conversation.archived &&
        (conversation.messages.length > 0 ||
          conversation.draft.trim() ||
          conversation.titleEdited),
    ),
  ).slice(0, 6);
  return (
    <section className="recent-conversations" aria-label={t("گفتگوهای اخیر")}>
      <p className="nav-group-label">
        {t("گفتگوهای اخیر")}
        {" "}<span>{t("محلی")}</span>
      </p>
      {recent.length === 0 && (
        <p className="conversation-list-empty">
          {t("هنوز گفتگویی شروع نشده است.")}
        </p>
      )}
      {recent.map((conversation) => (
        <button
          type="button"
          key={conversation.id}
          className={`conversation-item ${conversation.id === active.id ? "selected" : ""}`}
          aria-pressed={conversation.id === active.id}
          title={conversation.title}
          onClick={() => {
            selectConversation(conversation.id);
            router.push("/chat");
            onNavigate?.();
          }}
        >
          {conversation.pinned ? (
            <Pin size={15} aria-hidden="true" />
          ) : (
            <MessageSquare size={15} aria-hidden="true" />
          )}
          <span>{conversation.title}</span>
          {conversation.sample && <small>{t("نمونه")}</small>}
        </button>
      ))}
      <p className="session-note">{t("ذخیره فقط در همین مرورگر")}</p>
    </section>
  );
}
