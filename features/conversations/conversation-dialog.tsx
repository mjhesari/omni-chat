"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Archive, Pencil, Trash2, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "@/features/chat/chat-provider";
import type { Conversation } from "@/lib/types/chat";

export type ConversationAction = {
  kind: "rename" | "archive" | "delete";
  conversation: Conversation;
};

export function ConversationDialog({
  action,
  onClose,
}: {
  action: ConversationAction;
  onClose: () => void;
}) {
  const { t } = useI18n();

  const { renameConversation, archiveConversation, deleteConversation } =
    useChat();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(action.conversation.title);
  const [error, setError] = useState("");
  const heading =
    action.kind === "rename"
      ? "تغییر نام گفتگو"
      : action.kind === "archive"
        ? "بایگانی گفتگو؟"
        : "حذف گفتگو؟";
  const Icon =
    action.kind === "rename"
      ? Pencil
      : action.kind === "archive"
        ? Archive
        : Trash2;

  useEffect(() => {
    dialog.current?.showModal();
    if (action.kind === "rename") input.current?.focus();
  }, [action.kind]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (
      action.kind === "rename" &&
      (!title.trim() || title.trim().length > 80)
    ) {
      setError("نام گفتگو باید بین ۱ و ۸۰ نویسه باشد.");
      return;
    }
    dialog.current?.close();
    if (action.kind === "rename")
      renameConversation(action.conversation.id, title);
    else if (action.kind === "archive")
      archiveConversation(action.conversation.id);
    else deleteConversation(action.conversation.id);
    onClose();
    if (action.kind !== "rename")
      requestAnimationFrame(() =>
        document.getElementById("collection-title")?.focus(),
      );
  }

  return (
    <Modal
      dialogRef={dialog}
      labelledBy="conversation-dialog-title"
      className="management-dialog"
      onClose={onClose}
    >
      <div className="management-dialog-heading">
        <span
          className={`management-dialog-icon ${action.kind === "delete" ? "danger-icon" : ""}`}
        >
          <Icon size={22} aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن پنجرهٔ گفتگو")}
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <h2 id="conversation-dialog-title">{heading}</h2>
      <form noValidate onSubmit={submit}>
        {action.kind === "rename" ? (
          <label className="management-field">
            {t("نام گفتگو")}
            <input
              ref={input}
              maxLength={80}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "rename-error" : undefined}
            />
          </label>
        ) : (
          <>
            <p className="dialog-subject" dir="auto">
              {action.conversation.title}
            </p>
            <p className="dialog-explanation">
              {action.kind === "archive"
                ? t(
                    "گفتگو از فهرست اصلی کنار می‌رود. می‌توانید آن را از بخش بایگانی بازگردانید. پاسخ در حال تولید نیز متوقف می‌شود.",
                  )
                : t(
                    "این گفتگو، پیام‌ها و پیش‌نویس آن از این مرورگر حذف می‌شوند. این کار قابل بازگشت نیست.",
                  )}
            </p>
          </>
        )}
        {error && (
          <p id="rename-error" className="inline-error" role="alert">
            {t(error)}
          </p>
        )}
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            {t("انصراف")}
          </button>
          <button
            type="submit"
            className={
              action.kind === "delete" ? "danger-button" : "primary-button"
            }
          >
            {action.kind === "rename"
              ? t("ذخیرهٔ نام")
              : action.kind === "archive"
                ? t("تأیید بایگانی")
                : t("تأیید حذف گفتگو")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
