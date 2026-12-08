"use client";
import { useI18n } from "@/lib/i18n";

import { useRef, useState, type FormEvent } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "./chat-provider";
import type { MockScenario } from "@/lib/types/chat";
import { validGenerationParameters } from "@/lib/generation";

export function ChatDetails() {
  const { t } = useI18n();

  const {
    active,
    target,
    targets,
    streaming,
    scenario,
    setScenario,
    setParameters,
    storageReady,
    mode,
  } = useChat();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(active.parameters);
  const [nextScenario, setNextScenario] = useState<MockScenario>(scenario);
  const [error, setError] = useState("");

  function save(event: FormEvent) {
    event.preventDefault();
    if (!validGenerationParameters(draft)) {
      setError(
        "Temperature باید بین ۰ و ۲ و سقف توکن یک عدد صحیح بین ۶۴ و ۸۱۹۲ باشد.",
      );
      return;
    }
    setParameters(draft);
    setScenario(nextScenario);
    dialog.current?.close();
  }

  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={t("جزئیات و تنظیمات گفتگو")}
        title={t("جزئیات و تنظیمات گفتگو")}
        aria-haspopup="dialog"
        disabled={streaming || !storageReady}
        onClick={() => {
          setDraft({ ...active.parameters });
          setNextScenario(scenario);
          setError("");
          dialog.current?.showModal();
        }}
      >
        <SlidersHorizontal size={19} aria-hidden="true" />
      </button>
      <Modal
        dialogRef={dialog}
        labelledBy="chat-details-title"
        className="details-dialog"
      >
        <div className="picker-heading">
          <div>
            <h2 id="chat-details-title">{t("جزئیات گفتگو")}</h2>
            <p>
              {t("تنظیمات فقط برای همین گفتگو ·")}{" "}
              {mode === "gateway" ? "OmniRoute" : "Mock"}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t("بستن جزئیات")}
            onClick={() => dialog.current?.close()}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="details-body">
          <dl className="context-facts">
            <div>
              <dt>{t("هدف انتخاب‌شده")}</dt>
              <dd dir="ltr">{target?.name ?? t("نامشخص")}</dd>
            </div>
            <div>
              <dt>{t("نوع")}</dt>
              <dd>
                {target?.kind === "combo" ? t("کامبو") : t("مدل")}
                {mode === "mock" ? t("· نمونه") : t("· درگاه")}
              </dd>
            </div>
            {target?.kind === "combo" && (
              <div>
                <dt>{t("استراتژی")}</dt>
                <dd>{target.strategy ?? t("نامشخص")}</dd>
              </div>
            )}
            {target?.kind === "combo" && (
              <div>
                <dt>{t("مدل‌های عضو")}</dt>
                <dd>
                  {target.modelRefs
                    ? target.modelRefs
                        .map(
                          (id) =>
                            targets.find((item) => item.id === id)?.name ?? id,
                        )
                        .join("، ")
                    : t("نامشخص")}
                </dd>
              </div>
            )}
            <div>
              <dt>{t("توکن‌های مصرف‌شده")}</dt>
              <dd>{t("در دسترس نیست")}</dd>
            </div>
            <div>
              <dt>{t("زمان پاسخ واقعی")}</dt>
              <dd>{t("در دسترس نیست")}</dd>
            </div>
          </dl>
          {mode === "mock" && target?.kind === "combo" && (
            <p className="field-hint">
              {t(
                "انتخاب کامبو فقط پاسخ Mock می‌سازد؛ مسیریابی و fallback واقعی در چت اجرا نمی‌شوند.",
              )}
            </p>
          )}
          <form onSubmit={save} className="generation-form" noValidate>
            <p className="form-section-title">{t("پارامترهای تولید")}</p>
            <p className="field-hint">
              {mode === "gateway"
                ? t(
                    "پارامترها همراه متن به درگاه ارسال می‌شوند؛ پشتیبانی هر پارامتر به مدل بستگی دارد.",
                  )
                : t(
                    "در این نسخه ذخیره می‌شوند؛ پاسخ Mock از پیش آماده است و با این پارامترها تغییر نمی‌کند.",
                  )}
            </p>
            <div className="parameter-grid">
              <label>
                Temperature
                <input
                  type="number"
                  min="0"
                  max="2"
                  step="0.1"
                  value={
                    Number.isNaN(draft.temperature) ? "" : draft.temperature
                  }
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      temperature: event.target.valueAsNumber,
                    })
                  }
                  required
                  dir="ltr"
                />
              </label>
              <label>
                {t("سقف توکن")}
                <input
                  type="number"
                  min="64"
                  max="8192"
                  step="1"
                  value={Number.isNaN(draft.maxTokens) ? "" : draft.maxTokens}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      maxTokens: event.target.valueAsNumber,
                    })
                  }
                  required
                  dir="ltr"
                />
              </label>
            </div>
            <label>
              {t("پرامپت سیستمی")}
              <textarea
                rows={3}
                maxLength={4000}
                value={draft.systemPrompt}
                onChange={(event) =>
                  setDraft({ ...draft, systemPrompt: event.target.value })
                }
                placeholder={t("راهنمای رفتار دستیار…")}
              />
            </label>
            {mode === "mock" && (
              <>
                <label>
                  {t("آزمایش حالت پاسخ بعدی")}
                  <select
                    value={nextScenario}
                    onChange={(event) =>
                      setNextScenario(event.target.value as MockScenario)
                    }
                  >
                    <option value="normal">{t("پاسخ عادی آزمایشی")}</option>
                    <option value="error">{t("شبیه‌سازی خطا")}</option>
                    <option value="empty">{t("شبیه‌سازی پاسخ خالی")}</option>
                  </select>
                </label>
                <p className="field-hint">
                  {t(
                    "حالت آزمایش فقط یک بار اجرا می‌شود؛ تلاش دوباره پاسخ عادی می‌سازد.",
                  )}
                </p>
              </>
            )}
            {error && (
              <p className="inline-error" role="alert">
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
              <button type="submit" className="primary-button">
                {t("ذخیرهٔ تنظیمات")}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
