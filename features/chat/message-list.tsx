"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import {
  LoaderCircle,
  Network,
  Paperclip,
  Pencil,
  RotateCcw,
  User,
} from "lucide-react";
import type { ChatMessage } from "@/lib/types/chat";
import { useChat } from "./chat-provider";
import { MessageContent } from "./message-content";
import { CopyButton } from "@/components/ui/copy-button";

function Message({
  message,
  lastAssistant,
}: {
  message: ChatMessage;
  lastAssistant: boolean;
}) {
  const { t } = useI18n();

  const { targets, streaming, target, editMessage, regenerate, mode } =
    useChat();
  const source = message.source ?? mode;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const isAssistant = message.role === "assistant";
  const author = isAssistant
    ? (targets.find((item) => item.id === message.targetId)?.name ??
      (source === "gateway"
        ? (message.targetId ?? "دستیار")
        : "دستیار آزمایشی"))
    : "شما";
  const canGenerate = !streaming && target?.status === "available";

  return (
    <article
      className={`chat-message ${isAssistant ? "assistant-message" : "user-message"}`}
      aria-label={isAssistant ? t("پاسخ دستیار") : t("پیام شما")}
      data-message-id={message.id}
    >
      <div
        className={`message-avatar ${isAssistant ? "assistant-avatar" : ""}`}
      >
        {isAssistant ? (
          <Network size={18} aria-hidden="true" />
        ) : (
          <User size={18} aria-hidden="true" />
        )}
      </div>
      <div className="message-body">
        <div className="message-author">
          <h2 dir="auto">{author}</h2>
          {isAssistant && (
            <span className="target-kind" dir="ltr">
              {source === "gateway" ? "OmniRoute" : "Mock"}
            </span>
          )}
          {message.status === "stopped" && (
            <span className="message-status">{t("متوقف شد")}</span>
          )}
        </div>
        {editing ? (
          <form
            className="message-edit"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim() && canGenerate) {
                editMessage(message.id, draft);
                setEditing(false);
              }
            }}
          >
            <label className="sr-only" htmlFor={`edit-${message.id}`}>
              {t("ویرایش پیام")}
            </label>
            <textarea
              id={`edit-${message.id}`}
              rows={4}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={12000}
              required
              dir="auto"
            />
            <p className="field-hint">
              {t(
                "با ذخیره، پیام‌ها و پاسخ‌های بعد از این پیام جایگزین می‌شوند.",
              )}
            </p>
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditing(false)}
              >
                {t("انصراف از ویرایش")}
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={!draft.trim() || !canGenerate}
              >
                {t("ذخیره و پاسخ مجدد")}
              </button>
            </div>
          </form>
        ) : (
          <>
            {message.content &&
              (isAssistant ? (
                <MessageContent content={message.content} />
              ) : (
                <p className="user-content" dir="auto">
                  {message.content}
                </p>
              ))}
            {message.attachments && message.attachments.length > 0 && (
              <div className="attachment-list">
                {message.attachments.map((file) => (
                  <span className="attachment-chip" key={file.id}>
                    <Paperclip size={14} aria-hidden="true" />
                    <span dir="auto">{file.name}</span>
                    <small>{t("نمایشی")}</small>
                  </span>
                ))}
              </div>
            )}
            {message.status === "streaming" && (
              <div className="streaming-indicator" role="status">
                <LoaderCircle size={15} className="spin" aria-hidden="true" />
                {source === "gateway"
                  ? t("در حال دریافت پاسخ…")
                  : message.content
                    ? t("در حال نوشتن پاسخ آزمایشی…")
                    : t("در حال آماده‌سازی پاسخ آزمایشی…")}
              </div>
            )}
            {message.status === "error" && (
              <div className="message-error" role="alert">
                <p>{t(message.error)}</p>
                {lastAssistant && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={!canGenerate}
                    onClick={() => regenerate(message.id)}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    {t("تلاش دوباره")}
                  </button>
                )}
              </div>
            )}
            {isAssistant &&
              !message.content &&
              message.status === "complete" && (
                <p className="empty-response">
                  {source === "gateway"
                    ? t(
                        "درگاه متن پاسخی برنگرداند. می‌توانید دوباره تلاش کنید.",
                      )
                    : t("پاسخ آزمایشی خالی بود. می‌توانید دوباره تلاش کنید.")}
                </p>
              )}
            {isAssistant &&
              !message.content &&
              message.status === "stopped" && (
                <p className="empty-response">
                  {t("تولید پاسخ قبل از دریافت متن متوقف شد.")}
                </p>
              )}
            <div className="message-actions">
              <CopyButton
                text={message.content}
                label={isAssistant ? t("کپی پاسخ") : t("کپی پیام")}
                disabled={!message.content || message.status === "streaming"}
              />
              {!isAssistant && (
                <button
                  type="button"
                  className="text-action"
                  disabled={!canGenerate}
                  onClick={() => {
                    setDraft(message.content);
                    setEditing(true);
                  }}
                >
                  <Pencil size={14} aria-hidden="true" />
                  {t("ویرایش پیام")}
                </button>
              )}
              {isAssistant && lastAssistant && message.status !== "error" && (
                <button
                  type="button"
                  className="text-action"
                  disabled={!canGenerate}
                  onClick={() => regenerate(message.id)}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  {t("تولید مجدد")}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export function MessageList() {
  const { t } = useI18n();

  const { active } = useChat();
  const lastAssistantId = active.messages.findLast(
    (message) => message.role === "assistant",
  )?.id;
  return (
    <div className="message-list" aria-label={t("پیام‌های گفتگو")}>
      {active.messages.map((message) => (
        <Message
          key={message.id}
          message={message}
          lastAssistant={message.id === lastAssistantId}
        />
      ))}
    </div>
  );
}
