"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Blocks, ChevronDown, ChevronUp, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "@/features/chat/chat-provider";
import { CatalogStatus } from "@/features/catalog/catalog-common";
import { comboStrategyLabels } from "@/lib/combo-utils";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import type { ComboDraft, ComboErrors, ComboRecord } from "@/lib/types/combo";

export function ComboEditor({
  combo,
  models,
  providers,
  onClose,
  onSaved,
}: {
  combo?: ComboRecord;
  models: CatalogModel[];
  providers: CatalogProvider[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { locale, t } = useI18n();

  const { saveCombo, streaming } = useChat();
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<ComboDraft>({
    name: combo?.name ?? "",
    description: combo?.description ?? "",
    strategy: combo?.strategy ?? "",
    modelRefs: combo?.modelRefs ? [...combo.modelRefs] : [],
    status: combo?.status ?? "available",
  });
  const [errors, setErrors] = useState<ComboErrors>({});
  useEffect(() => {
    dialog.current?.showModal();
    nameInput.current?.focus();
  }, []);

  function toggleModel(id: string) {
    setDraft((current) => ({
      ...current,
      modelRefs: current.modelRefs.includes(id)
        ? current.modelRefs.filter((ref) => ref !== id)
        : [...current.modelRefs, id],
    }));
  }
  function move(id: string, offset: number) {
    const refs = [...draft.modelRefs];
    const index = refs.indexOf(id);
    const next = index + offset;
    if (index < 0 || next < 0 || next >= refs.length) return;
    [refs[index], refs[next]] = [refs[next], refs[index]];
    setDraft({ ...draft, modelRefs: refs });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const result = saveCombo(draft, combo?.id);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    dialog.current?.close();
    onClose();
    onSaved(
      result.persisted
        ? "طرح Mock در همین مرورگر ذخیره شد؛ روی Gateway ثبت نشده است."
        : "طرح Mock فقط در همین نشست اعمال شد؛ ذخیرهٔ مرورگر در دسترس نیست.",
    );
  }

  return (
    <Modal
      dialogRef={dialog}
      labelledBy="combo-editor-title"
      className="management-dialog combo-editor-dialog"
      onClose={onClose}
    >
      <div className="management-dialog-heading">
        <span className="management-dialog-icon">
          <Blocks size={23} aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن فرم کامبو")}
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <h2 id="combo-editor-title">
        {combo
          ? t("ویرایش کامبو · Prototype Mock")
          : t("کامبوی جدید · Prototype Mock")}
      </h2>
      <p className="combo-editor-notice">
        {t(
          "این فرم فقط طرح محلی می‌سازد. API ساخت/ویرایش OmniRoute هنوز تأیید نشده و هیچ تغییری روی Gateway اعمال نمی‌شود.",
        )}
      </p>
      <form noValidate onSubmit={submit}>
        <div className="combo-editor-fields">
          <label className="management-field">
            {t("نام کامبو")}
            <input
              ref={nameInput}
              value={draft.name}
              maxLength={80}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "combo-name-error" : undefined}
            />
          </label>
          {errors.name && (
            <p id="combo-name-error" className="inline-error" role="alert">
              {t(errors.name)}
            </p>
          )}
          <label className="management-field">
            {t("توضیح اختیاری")}
            <textarea
              rows={3}
              value={draft.description}
              maxLength={1000}
              onChange={(event) =>
                setDraft({ ...draft, description: event.target.value })
              }
            />
          </label>
          <div className="combo-editor-selects">
            <label className="management-field">
              {t("استراتژی نمونه")}
              <select
                aria-label={t("استراتژی نمونه")}
                value={draft.strategy}
                onChange={(event) =>
                  setDraft({ ...draft, strategy: event.target.value })
                }
              >
                <option value="">{t("نامشخص")}</option>
                {Object.entries(comboStrategyLabels).map(([id, label]) => (
                  <option key={id} value={id}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </label>
            <label className="management-field">
              {t("وضعیت نمونه")}
              <select
                aria-label={t("وضعیت نمونهٔ کامبو")}
                value={draft.status}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    status: event.target.value as ComboRecord["status"],
                  })
                }
              >
                <option value="available">{t("در دسترس · Mock")}</option>
                <option value="unknown">{t("نامشخص")}</option>
                <option value="unavailable">{t("خارج از دسترس · Mock")}</option>
              </select>
            </label>
          </div>
          {errors.strategy && (
            <p className="inline-error" role="alert">
              {t(errors.strategy)}
            </p>
          )}
          {errors.status && (
            <p className="inline-error" role="alert">
              {t(errors.status)}
            </p>
          )}
          <fieldset className="combo-model-choices">
            <legend>{t("مدل‌های عضو · نمونه")}</legend>
            <p className="field-hint">
              {t(
                "۱ تا ۶ عضو انتخاب کنید. ترتیب اعضا با کنترل‌های پایین قابل تغییر است.",
              )}
            </p>
            {models.map((model) => {
              const provider = providers.find(
                (entry) => entry.id === model.providerId,
              );
              return (
                <label className="combo-model-choice" key={model.id}>
                  <input
                    type="checkbox"
                    aria-label={t("عضویت {0}", {
                      "0": model.displayName ?? model.id,
                    })}
                    checked={draft.modelRefs.includes(model.id)}
                    onChange={() => toggleModel(model.id)}
                  />
                  <span>
                    <strong dir="ltr">{model.displayName ?? model.id}</strong>
                    <small dir="ltr">
                      {provider?.name ?? model.providerId}
                    </small>
                  </span>
                  <CatalogStatus status={model.status} />
                </label>
              );
            })}
          </fieldset>
          {errors.modelRefs && (
            <p className="inline-error" role="alert">
              {t(errors.modelRefs)}
            </p>
          )}
          {draft.modelRefs.length > 0 && (
            <section
              className="combo-member-order"
              aria-label={t("ترتیب اعضای کامبو")}
            >
              <h3>{t("ترتیب انتخاب‌شده")}</h3>
              <ol>
                {draft.modelRefs.map((id, index) => (
                  <li key={id}>
                    <span className="combo-order-number">
                      {(index + 1).toLocaleString(locale)}
                    </span>
                    <strong dir="ltr">
                      {models.find((model) => model.id === id)?.displayName ??
                        id}
                    </strong>
                    <div>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("انتقال {0} به بالا", { "0": id })}
                        disabled={index === 0}
                        onClick={() => move(id, -1)}
                      >
                        <ChevronUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("انتقال {0} به پایین", { "0": id })}
                        disabled={index === draft.modelRefs.length - 1}
                        onClick={() => move(id, 1)}
                      >
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("حذف عضویت {0}", { "0": id })}
                        onClick={() => toggleModel(id)}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {errors.description && (
            <p className="inline-error" role="alert">
              {t(errors.description)}
            </p>
          )}
          {errors.form && (
            <p className="inline-error" role="alert">
              {t(errors.form)}
            </p>
          )}
        </div>
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            {t("انصراف")}
          </button>
          <button type="submit" className="primary-button" disabled={streaming}>
            {t("ذخیرهٔ طرح Mock")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
