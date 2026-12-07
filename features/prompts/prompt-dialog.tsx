"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Trash2, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "@/features/chat/chat-provider";
import { promptCategories } from "@/lib/adapters/mock/prompt-data";
import type { PromptCategory, PromptTemplate } from "@/lib/types/prompt";

export type PromptAction =
  { kind: "create" } | { kind: "edit" | "delete"; prompt: PromptTemplate };

export function PromptDialog({
  action,
  onClose,
}: {
  action: PromptAction;
  onClose: () => void;
}) {
  const { savePrompt, deletePrompt } = useChat();
  const original = action.kind === "create" ? null : action.prompt;
  const [draft, setDraft] = useState({
    title: original?.title ?? "",
    description: original?.description ?? "",
    content: original?.content ?? "",
    category: original?.category ?? ("general" as PromptCategory),
  });
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const deleting = action.kind === "delete";

  useEffect(() => {
    dialog.current?.showModal();
    if (!deleting) titleInput.current?.focus();
  }, [deleting]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (
      !deleting &&
      (!draft.title.trim() ||
        draft.title.trim().length > 80 ||
        !draft.content.trim() ||
        draft.content.length > 12000 ||
        draft.description.length > 200)
    ) {
      setError(
        "عنوان بین ۱ تا ۸۰ نویسه، توضیح حداکثر ۲۰۰ و متن پرامپت بین ۱ تا ۱۲۰۰۰ نویسه باشد.",
      );
      return;
    }
    dialog.current?.close();
    if (action.kind === "delete") deletePrompt(action.prompt.id);
    else
      savePrompt(draft, action.kind === "edit" ? action.prompt.id : undefined);
    onClose();
    if (deleting)
      requestAnimationFrame(() =>
        document.getElementById("collection-title")?.focus(),
      );
  }

  return (
    <Modal
      dialogRef={dialog}
      labelledBy="prompt-dialog-title"
      className={`management-dialog ${!deleting ? "prompt-editor-dialog" : ""}`}
      onClose={onClose}
    >
      <div className="management-dialog-heading">
        <span
          className={`management-dialog-icon ${deleting ? "danger-icon" : ""}`}
        >
          {deleting ? (
            <Trash2 size={22} aria-hidden="true" />
          ) : (
            <BookOpen size={22} aria-hidden="true" />
          )}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="بستن پنجرهٔ پرامپت"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <h2 id="prompt-dialog-title">
        {deleting
          ? "حذف پرامپت؟"
          : action.kind === "edit"
            ? "ویرایش پرامپت"
            : "پرامپت جدید"}
      </h2>
      <form noValidate onSubmit={submit}>
        {deleting ? (
          <>
            <p className="dialog-subject" dir="auto">
              {original?.title}
            </p>
            <p className="dialog-explanation">
              این پرامپت از کتابخانهٔ همین مرورگر حذف می‌شود. گفتگوهایی که با آن
              شروع کرده‌اید باقی می‌مانند.
            </p>
          </>
        ) : (
          <div className="prompt-form-fields">
            <label className="management-field">
              عنوان
              <input
                ref={titleInput}
                value={draft.title}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
                maxLength={80}
                placeholder="مثلاً: بازبینی یک متن"
              />
            </label>
            <label className="management-field">
              توضیح کوتاه <span className="optional-label">اختیاری</span>
              <input
                value={draft.description}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
                maxLength={200}
                placeholder="این پرامپت برای چه کاری است؟"
              />
            </label>
            <label className="management-field">
              دسته‌بندی
              <select
                aria-label="دسته‌بندی"
                value={draft.category}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    category: event.target.value as PromptCategory,
                  })
                }
              >
                {Object.entries(promptCategories).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="management-field">
              متن پرامپت
              <textarea
                rows={7}
                value={draft.content}
                onChange={(event) =>
                  setDraft({ ...draft, content: event.target.value })
                }
                maxLength={12000}
                placeholder="دستور یا پرسش قابل استفادهٔ دوباره را اینجا بنویسید…"
                dir="auto"
              />
            </label>
            <p className="field-hint">
              هنگام استفاده، متن در یک گفتگوی جدید قرار می‌گیرد و خودکار ارسال
              نمی‌شود.
            </p>
          </div>
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            انصراف
          </button>
          <button
            type="submit"
            className={deleting ? "danger-button" : "primary-button"}
          >
            {deleting ? "تأیید حذف پرامپت" : "ذخیرهٔ پرامپت"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
