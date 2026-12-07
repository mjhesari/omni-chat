"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Blocks, ChevronDown, ChevronUp, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useChat } from "@/features/chat/chat-provider";
import { CatalogStatus } from "@/features/catalog/catalog-common";
import { comboStrategyLabels } from "@/lib/adapters/mock/combo-data";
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
          aria-label="بستن فرم کامبو"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <h2 id="combo-editor-title">
        {combo
          ? "ویرایش کامبو · Prototype Mock"
          : "کامبوی جدید · Prototype Mock"}
      </h2>
      <p className="combo-editor-notice">
        این فرم فقط طرح محلی می‌سازد. API ساخت/ویرایش OmniRoute هنوز تأیید نشده
        و هیچ تغییری روی Gateway اعمال نمی‌شود.
      </p>
      <form noValidate onSubmit={submit}>
        <div className="combo-editor-fields">
          <label className="management-field">
            نام کامبو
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
              {errors.name}
            </p>
          )}
          <label className="management-field">
            توضیح اختیاری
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
              استراتژی نمونه
              <select
                aria-label="استراتژی نمونه"
                value={draft.strategy}
                onChange={(event) =>
                  setDraft({ ...draft, strategy: event.target.value })
                }
              >
                <option value="">نامشخص</option>
                {Object.entries(comboStrategyLabels).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="management-field">
              وضعیت نمونه
              <select
                aria-label="وضعیت نمونهٔ کامبو"
                value={draft.status}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    status: event.target.value as ComboRecord["status"],
                  })
                }
              >
                <option value="available">در دسترس · Mock</option>
                <option value="unknown">نامشخص</option>
                <option value="unavailable">خارج از دسترس · Mock</option>
              </select>
            </label>
          </div>
          {errors.strategy && (
            <p className="inline-error" role="alert">
              {errors.strategy}
            </p>
          )}
          {errors.status && (
            <p className="inline-error" role="alert">
              {errors.status}
            </p>
          )}
          <fieldset className="combo-model-choices">
            <legend>مدل‌های عضو · نمونه</legend>
            <p className="field-hint">
              ۱ تا ۶ عضو انتخاب کنید. ترتیب اعضا با کنترل‌های پایین قابل تغییر
              است.
            </p>
            {models.map((model) => {
              const provider = providers.find(
                (entry) => entry.id === model.providerId,
              );
              return (
                <label className="combo-model-choice" key={model.id}>
                  <input
                    type="checkbox"
                    aria-label={`عضویت ${model.displayName ?? model.id}`}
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
              {errors.modelRefs}
            </p>
          )}
          {draft.modelRefs.length > 0 && (
            <section
              className="combo-member-order"
              aria-label="ترتیب اعضای کامبو"
            >
              <h3>ترتیب انتخاب‌شده</h3>
              <ol>
                {draft.modelRefs.map((id, index) => (
                  <li key={id}>
                    <span className="combo-order-number">
                      {(index + 1).toLocaleString("fa-IR")}
                    </span>
                    <strong dir="ltr">
                      {models.find((model) => model.id === id)?.displayName ??
                        id}
                    </strong>
                    <div>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`انتقال ${id} به بالا`}
                        disabled={index === 0}
                        onClick={() => move(id, -1)}
                      >
                        <ChevronUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`انتقال ${id} به پایین`}
                        disabled={index === draft.modelRefs.length - 1}
                        onClick={() => move(id, 1)}
                      >
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`حذف عضویت ${id}`}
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
              {errors.description}
            </p>
          )}
          {errors.form && (
            <p className="inline-error" role="alert">
              {errors.form}
            </p>
          )}
        </div>
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            انصراف
          </button>
          <button type="submit" className="primary-button" disabled={streaming}>
            ذخیرهٔ طرح Mock
          </button>
        </div>
      </form>
    </Modal>
  );
}
