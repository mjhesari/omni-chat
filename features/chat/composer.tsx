"use client";
import { useI18n } from "@/lib/i18n";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, Paperclip, Square, X } from "lucide-react";
import { useChat } from "./chat-provider";
import { usePreferences } from "@/features/settings/preferences-provider";
import { ModelPicker } from "./model-picker";

export function Composer() {
  const { t } = useI18n();

  const {
    active,
    target,
    streaming,
    catalogStatus,
    send,
    stop,
    setDraft,
    setAttachments,
    storageReady,
    mode,
  } = useChat();
  const { preferences } = usePreferences();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [attachmentError, setAttachmentError] = useState("");
  const canSend =
    active.draft.trim().length > 0 &&
    storageReady &&
    target?.status === "available" &&
    catalogStatus === "ready" &&
    !streaming;
  const sessionStatus = streaming
    ? t("در حال پاسخ…")
    : catalogStatus === "loading" || !storageReady
      ? t("در حال بارگذاری…")
      : catalogStatus === "error"
        ? t("فهرست در دسترس نیست")
        : target?.status === "available"
          ? t("آماده", "Ready")
          : t("انتخاب مدل");

  useEffect(() => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 180)}px`;
  }, [active.draft, active.id]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      event.nativeEvent.keyCode !== 229
    ) {
      event.preventDefault();
      if (canSend) send();
    }
  }

  function attach(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (
      mode === "gateway" ||
      !preferences.showMockAttachments ||
      !storageReady ||
      streaming
    )
      return;
    if (files.length + active.attachments.length > 3) {
      setAttachmentError("حداکثر ۳ پیوست نمایشی انتخاب کنید.");
      return;
    }
    if (files.some((file) => file.size > 10 * 1024 * 1024)) {
      setAttachmentError("حجم هر فایل باید حداکثر ۱۰ مگابایت باشد.");
      return;
    }
    setAttachmentError("");
    setAttachments([
      ...active.attachments,
      ...files.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
      })),
    ]);
  }

  return (
    <div className="composer-container">
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSend) send();
        }}
      >
        {active.attachments.length > 0 && (
          <div className="attachment-list">
            {active.attachments.map((file) => (
              <span className="attachment-chip" key={file.id}>
                <Paperclip size={14} aria-hidden="true" />
                <span dir="auto">{file.name}</span>
                <button
                  type="button"
                  className="attachment-remove"
                  aria-label={t("حذف پیوست {0}", { "0": file.name })}
                  disabled={streaming}
                  onClick={() =>
                    setAttachments(
                      active.attachments.filter((item) => item.id !== file.id),
                    )
                  }
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
        <label className="sr-only" htmlFor="chat-composer">
          {t("پیام شما")}
        </label>
        <textarea
          id="chat-composer"
          ref={textarea}
          rows={2}
          maxLength={12000}
          value={active.draft}
          disabled={!storageReady}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t("از کجا شروع کنیم؟")}
          aria-describedby="composer-hint"
          dir="auto"
        />
        <div className="composer-controls">
          <div className="composer-tools">
            {mode === "mock" && preferences.showMockAttachments && (
              <button
                type="button"
                className="icon-button"
                aria-label={t("افزودن پیوست نمایشی")}
                title={t("پیوست نمایشی؛ فقط نام فایل نگه داشته می‌شود")}
                disabled={streaming || !storageReady}
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip size={19} aria-hidden="true" />
              </button>
            )}
            {mode === "mock" && (
              <input
                ref={fileInput}
                type="file"
                className="sr-only"
                tabIndex={-1}
                aria-label={t("انتخاب فایل نمایشی")}
                multiple
                onChange={attach}
              />
            )}
            <span className="composer-mock-label">
              {mode === "gateway" ? (
                <>
                  {t("چت واقعی")}
                  {" "}<span dir="ltr">OmniRoute</span>
                </>
              ) : (
                <>
                  {t("پاسخ آزمایشی")}
                  {" "}<span dir="ltr">Mock</span>
                </>
              )}
            </span>
          </div>
          {streaming ? (
            <button
              type="button"
              className="send-button stop-button"
              aria-label={t("توقف پاسخ")}
              onClick={stop}
            >
              <Square size={16} fill="currentColor" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              className="send-button"
              aria-label={t("ارسال پیام")}
              title={t("ارسال با Enter؛ خط جدید با Shift+Enter")}
              disabled={!canSend}
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      <div className="composer-model-bar">
        <ModelPicker />
        <span className="composer-session-state">
          <span className={`chat-session-dot ${streaming ? "is-streaming" : ""} ${catalogStatus !== "ready" || target?.status !== "available" ? "is-pending" : ""}`} aria-hidden="true" />
          {sessionStatus}
        </span>
      </div>
      {attachmentError && (
        <p className="inline-error" role="alert">
          {t(attachmentError)}
        </p>
      )}
      {active.attachments.length > 0 && (
        <p className="field-hint">
          {t(
            "فقط نام و حجم فایل نگه داشته می‌شود؛ محتوا خوانده یا ارسال نمی‌شود.",
          )}
        </p>
      )}
      <p id="composer-hint" className="composer-hint">
        {catalogStatus === "loading" ? (
          t(
            mode === "gateway"
              ? "در حال دریافت مدل‌های درگاه…"
              : "در حال آماده‌سازی مدل‌های نمونه…",
          )
        ) : catalogStatus === "error" ? (
          t("فهرست مدل‌ها آماده نیست؛ از انتخاب مدل دوباره تلاش کنید.")
        ) : (
          <>
            {t("Enter برای ارسال")} {" "}<span aria-hidden="true">·</span>{" "}
            {t("Shift+Enter برای خط جدید")} {" "}<span aria-hidden="true">·</span>{" "}
            {t(
              mode === "gateway"
                ? "ارسال فقط متن؛ فایل پشتیبانی نمی‌شود."
                : "اتصال واقعی برقرار نیست.",
            )}
          </>
        )}
      </p>
    </div>
  );
}
