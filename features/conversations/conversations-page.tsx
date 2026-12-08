"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  History,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import {
  formatActivity,
  normalizeSearch,
  sortConversations,
} from "@/lib/workspace-utils";
import {
  ConversationDialog,
  type ConversationAction,
} from "./conversation-dialog";

export function ConversationsPage() {
  const { locale, t } = useI18n();

  const {
    conversations,
    selectConversation,
    newConversation,
    togglePin,
    restoreConversation,
    targets,
    storageReady,
  } = useChat();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"active" | "pinned" | "archived">(
    "active",
  );
  const [action, setAction] = useState<ConversationAction | null>(null);
  const router = useRouter();
  const saved = conversations.filter(
    (item) =>
      item.messages.length > 0 ||
      item.draft.trim() ||
      item.attachments.length > 0 ||
      item.titleEdited ||
      item.archived,
  );
  const filtered = sortConversations(
    saved.filter(
      (item) =>
        (filter === "archived"
          ? item.archived
          : !item.archived && (filter !== "pinned" || item.pinned)) &&
        normalizeSearch(
          `${item.title} ${item.draft} ${item.messages.map((message) => message.content).join(" ")}`,
        ).includes(normalizeSearch(query)),
    ),
  );
  const counts = {
    active: saved.filter((item) => !item.archived).length,
    pinned: saved.filter((item) => !item.archived && item.pinned).length,
    archived: saved.filter((item) => item.archived).length,
  };

  return (
    <div className="collection-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              WORKSPACE / CONVERSATIONS
            </p>
            <h1 id="collection-title" tabIndex={-1}>
              {t("گفتگوهای شما")}
            </h1>
            <p>{t("ایده‌ها را از همان‌جا که رها کردید، ادامه دهید.")}</p>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              newConversation();
              router.push("/chat");
            }}
          >
            <Plus size={17} aria-hidden="true" />
            {t("گفتگوی جدید")}
          </button>
        </div>
        <div className="collection-summary">
          <History size={17} aria-hidden="true" />
          <span>
            {counts.active.toLocaleString(locale)}
            {" "}{t("گفتگو در فضای کاری")}
          </span>
          <span className="collection-local-tag">{t("فقط در این مرورگر")}</span>
        </div>
        <div className="collection-controls">
          <div
            className="collection-tabs"
            role="group"
            aria-label={t("فیلتر گفتگوها")}
          >
            {(
              [
                ["active", "همه"],
                ["pinned", "سنجاق‌شده"],
                ["archived", "بایگانی"],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {t(label)}
                {" "}<span>{counts[key].toLocaleString(locale)}</span>
              </button>
            ))}
          </div>
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t("جستجوی گفتگوها")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("جستجو در نام و متن گفتگو…")}
            />
          </label>
        </div>
        {!storageReady ? (
          <div className="collection-loading" role="status">
            {t("در حال خواندن گفتگوهای این مرورگر…")}
          </div>
        ) : filtered.length === 0 ? (
          <div className="collection-empty">
            <MessageSquare size={30} aria-hidden="true" />
            <h2>
              {query
                ? t("گفتگویی پیدا نشد")
                : filter === "archived"
                  ? t("بایگانی شما خالی است")
                  : filter === "pinned"
                    ? t("هنوز گفتگویی سنجاق نشده")
                    : t("جای اولین گفتگوی شما")}
            </h2>
            <p>
              {query
                ? t("عبارت دیگری را امتحان کنید یا جستجو را پاک کنید.")
                : filter === "archived"
                  ? t("گفتگوهای بایگانی‌شده را اینجا پیدا می‌کنید.")
                  : filter === "pinned"
                    ? t(
                        "با دکمهٔ سنجاق کنار هر گفتگو، دسترسی به آن را آسان‌تر کنید.",
                      )
                    : t("یک گفتگو شروع کنید تا اینجا به آن برگردید.")}
            </p>
            {query && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setQuery("")}
              >
                {t("پاک کردن جستجو")}
              </button>
            )}
          </div>
        ) : (
          <div className="conversation-rows" aria-label={t("فهرست گفتگوها")}>
            {filtered.map((conversation) => {
              const preview =
                conversation.messages.find((message) => message.role === "user")
                  ?.content ||
                conversation.draft ||
                "این گفتگو هنوز پیامی ندارد.";
              const target = targets.find(
                (item) => item.id === conversation.targetId,
              );
              return (
                <article
                  key={conversation.id}
                  className="conversation-row"
                  aria-label={conversation.title}
                >
                  <span
                    className={`collection-row-icon ${conversation.pinned ? "pinned-icon" : ""}`}
                  >
                    {conversation.pinned ? (
                      <Pin size={20} aria-hidden="true" />
                    ) : conversation.archived ? (
                      <Archive size={20} aria-hidden="true" />
                    ) : (
                      <MessageSquare size={20} aria-hidden="true" />
                    )}
                  </span>
                  <div className="conversation-row-copy">
                    {conversation.archived ? (
                      <h2>{conversation.title}</h2>
                    ) : (
                      <h2>
                        <button
                          type="button"
                          onClick={() => {
                            selectConversation(conversation.id);
                            router.push("/chat");
                          }}
                          aria-label={t("باز کردن گفتگوی {0}", {
                            "0": conversation.title,
                          })}
                        >
                          {conversation.title}
                        </button>
                      </h2>
                    )}
                    <p dir="auto">{preview}</p>
                    <div className="conversation-metadata">
                      <time dateTime={conversation.updatedAt}>
                        {formatActivity(conversation.updatedAt, locale)}
                      </time>
                      <span>
                        {conversation.messages.length.toLocaleString(locale)}{" "}
                        {t("پیام")}
                      </span>
                      <span dir="ltr">
                        {target?.name ?? conversation.targetId}
                      </span>
                      {conversation.sample && (
                        <span className="sample-tag">{t("نمونه")}</span>
                      )}
                      {conversation.messages.length === 0 && (
                        <span>{t("پیش‌نویس")}</span>
                      )}
                    </div>
                  </div>
                  <div className="collection-row-actions">
                    {conversation.archived ? (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("بازگردانی {0}", {
                          "0": conversation.title,
                        })}
                        title={t("بازگردانی گفتگو")}
                        onClick={() => restoreConversation(conversation.id)}
                      >
                        <ArchiveRestore size={17} aria-hidden="true" />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`icon-button ${conversation.pinned ? "is-pinned" : ""}`}
                          aria-label={t("{0} {1}", {
                            "0": conversation.pinned
                              ? t("برداشتن سنجاق")
                              : t("سنجاق کردن"),
                            "1": conversation.title,
                          })}
                          aria-pressed={conversation.pinned}
                          title={
                            conversation.pinned
                              ? t("برداشتن سنجاق")
                              : t("سنجاق کردن")
                          }
                          onClick={() => togglePin(conversation.id)}
                        >
                          <Pin size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={t("بایگانی {0}", {
                            "0": conversation.title,
                          })}
                          title={t("بایگانی گفتگو")}
                          onClick={() =>
                            setAction({ kind: "archive", conversation })
                          }
                        >
                          <Archive size={17} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t("تغییر نام {0}", {
                        "0": conversation.title,
                      })}
                      title={t("تغییر نام گفتگو")}
                      onClick={() =>
                        setAction({ kind: "rename", conversation })
                      }
                    >
                      <Pencil size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-button destructive-control"
                      aria-label={t("حذف {0}", { "0": conversation.title })}
                      title={t("حذف گفتگو")}
                      onClick={() =>
                        setAction({ kind: "delete", conversation })
                      }
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="collection-footnote">
          {t(
            "گفتگوها محلی‌اند و پاسخ‌ها همچنان Mock هستند؛ همگام‌سازی با حساب یا درگاه انجام نمی‌شود.",
          )}
        </p>
      </div>
      {action && (
        <ConversationDialog
          key={`${action.kind}-${action.conversation.id}`}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}
