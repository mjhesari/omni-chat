"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { managementAdapter } from "@/lib/adapters/management";
import type {
  ManagedCombo,
  ManagedConnection,
  ManagementCatalog,
} from "@/lib/types/management";
import { Modal } from "@/components/ui/modal";

export type ManagementSelection =
  | { kind: "combo-create" }
  | { kind: "combo-update" | "combo-delete"; record: ManagedCombo }
  | { kind: "provider-update"; record: ManagedConnection }
  | { kind: "model-alias"; record: ManagementCatalog["models"][number] };

export function ManagementEditor({
  selection,
  catalog,
  onClose,
  onSaved,
}: {
  selection: ManagementSelection;
  catalog: ManagementCatalog;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();

  const combo =
    selection.kind === "combo-update" || selection.kind === "combo-delete"
      ? selection.record
      : undefined;
  const connection =
    selection.kind === "provider-update" ? selection.record : undefined;
  const model = selection.kind === "model-alias" ? selection.record : undefined;
  const create = selection.kind === "combo-create";
  const deleting = selection.kind === "combo-delete";
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const running = useRef(false);
  const [name, setName] = useState(
    combo?.name ?? connection?.name ?? model?.alias ?? "",
  );
  const [description, setDescription] = useState(combo?.description ?? "");
  const [strategy, setStrategy] = useState(create ? "priority" : "");
  const [replaceSteps, setReplaceSteps] = useState(create);
  const [steps, setSteps] = useState<string[]>(
    create
      ? [""]
      : (combo?.steps
          .filter((step) => step.kind === "model" && step.model)
          .map((step) => step.model!) ?? []),
  );
  const [active, setActive] = useState(
    connection?.active === undefined ? "" : String(connection.active),
  );
  const [changePriority, setChangePriority] = useState(false);
  const [priority, setPriority] = useState(String(connection?.priority ?? 1));
  const [confirmDelete, setConfirmDelete] = useState("");
  const [proposal, setProposal] = useState<Record<string, unknown> | null>(
    null,
  );
  const [review, setReview] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    return () => controller.current?.abort();
  }, []);
  function preview(event: FormEvent) {
    event.preventDefault();
    setError("");
    const value: Record<string, unknown> = {};
    const summary: string[] = [];
    const action: Record<string, unknown> = { kind: selection.kind };
    if (deleting) {
      if (!combo || confirmDelete !== combo.name) {
        setError("نام کامبو را دقیق وارد کنید.");
        return;
      }
      Object.assign(action, {
        id: combo.id,
        revision: combo.updatedAt,
        confirmation: combo.name,
      });
      summary.push(
        t("حذف کامبوی {0} از درگاه؛ این کار برگشت خودکار ندارد.", {
          "0": combo.name,
        }),
      );
    } else if (connection) {
      Object.assign(action, {
        id: connection.id,
        revision: connection.updatedAt,
        confirmation: connection.id,
      });
      if (name !== (connection.name ?? "")) {
        value.name = name;
        summary.push(t("نام اتصال: {0}", { "0": name || "خالی" }));
      }
      if (active && active !== String(connection.active)) {
        value.isActive = active === "true";
        summary.push(
          t("فعال: {0}", {
            "0":
              active === "true"
                ? "بله"
                : "خیر؛ درخواست‌های بعدی ممکن است تحت تأثیر قرار بگیرند",
          }),
        );
      }
      if (changePriority) {
        value.priority = Number(priority);
        summary.push(t("اولویت اتصال: {0}", { "0": priority }));
      }
    } else if (model) {
      Object.assign(action, {
        expectedAlias: model.alias,
        confirmation: model.id,
      });
      value.model = model.id;
      value.alias = name;
      summary.push(t("نام مستعار {0}: {1}", { "0": model.id, "1": name }));
    } else {
      if (
        !/^[a-zA-Z0-9_/.\-\[\] ]+$/.test(name.trim()) ||
        name.trim().length > 100
      ) {
        setError(
          "نام کامبو فقط می‌تواند شامل حروف لاتین، عدد و نشانه‌های اعلام‌شده باشد.",
        );
        return;
      }
      Object.assign(action, {
        ...(combo ? { id: combo.id, revision: combo.updatedAt } : {}),
        confirmation: combo?.name ?? name.trim(),
      });
      if (create || name !== combo?.name) {
        value.name = name;
        summary.push(t("نام کامبو: {0}", { "0": name }));
      }
      if (create || description !== (combo?.description ?? "")) {
        value.description = description;
        summary.push(t("توضیح: {0}", { "0": description || "خالی" }));
      }
      if (strategy) {
        value.strategy = strategy;
        summary.push(t("استراتژی: {0}", { "0": strategy }));
      }
      if (replaceSteps) {
        if (
          !steps.length ||
          steps.some((step) => !step) ||
          new Set(steps).size !== steps.length
        ) {
          setError("بین ۱ تا ۲۰ مدل متفاوت انتخاب کنید.");
          return;
        }
        value.models = steps;
        summary.push(t("ترتیب مدل‌ها: {0}", { "0": steps.join(" → ") }));
      }
    }
    if (!deleting && !Object.keys(value).length) {
      setError("تغییری برای ثبت وجود ندارد.");
      return;
    }
    if (!deleting) action.value = value;
    setProposal(action);
    setReview(summary);
  }
  async function commit() {
    if (!proposal || running.current || failed) return;
    running.current = true;
    setBusy(true);
    setError("");
    const request = new AbortController();
    controller.current = request;
    try {
      await managementAdapter.action(proposal, request.signal);
      if (!request.signal.aborted) {
        onSaved();
        dialog.current?.close();
      }
    } catch (reason) {
      if (!request.signal.aborted) {
        setError(
          (reason instanceof Error ? reason.message : "ثبت تغییر ناموفق بود.") +
            " پیش از تکرار، پنجره را ببندید و فهرست درگاه را تازه‌سازی کنید؛ نتیجهٔ درخواست قطع‌شده ممکن است نامشخص باشد.",
        );
        setFailed(true);
      }
    } finally {
      running.current = false;
      if (!request.signal.aborted) setBusy(false);
    }
  }
  const title = deleting
    ? "حذف واقعی کامبو"
    : create
      ? "ساخت کامبو روی درگاه"
      : connection
        ? "تنظیمات اتصال درگاه"
        : model
          ? "نام مستعار مدل"
          : "ویرایش کامبوی درگاه";
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="management-editor-title"
      className="live-dialog"
      onClose={onClose}
      dismissible={!busy}
    >
      <h2 id="management-editor-title">{title}</h2>
      <p>
        {t(
          "این تغییر روی OmniRoute ثبت می‌شود. هیچ کلید یا اعتبارنامه‌ای در این فرم دریافت نمی‌شود.",
        )}
      </p>
      {proposal ? (
        <>
          <h3>{t("بازبینی تغییرات")}</h3>
          <ul>
            {review.map((line, i) => (
              <li key={i} dir="auto">
                {line}
              </li>
            ))}
          </ul>
          <p>
            {t(
              "پیکربندی‌های پیشرفته‌ای که در این فرم تغییر نکرده‌اند حفظ می‌شوند. تغییر ترتیب مدل‌ها، تنظیمات اختصاصی مراحل قبلی را جایگزین می‌کند.",
            )}
          </p>
          <div className="live-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy || failed}
              onClick={() => setProposal(null)}
            >
              {t("بازگشت به فرم")}
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={busy || failed}
              onClick={() => void commit()}
            >
              {deleting ? t("تأیید حذف از درگاه") : t("تأیید و ثبت روی درگاه")}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={preview}>
          {deleting ? (
            <label>
              {t("نام کامبو برای تأیید حذف")}
              <input
                dir="ltr"
                value={confirmDelete}
                onChange={(e) => setConfirmDelete(e.target.value)}
                required
              />
            </label>
          ) : (
            <>
              <label>
                {model
                  ? t("نام مستعار جدید")
                  : connection
                    ? t("نام اتصال")
                    : t("نام کامبو")}
                <input
                  dir="auto"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={connection ? 200 : 100}
                  required={!connection}
                />
              </label>
              {(combo || create) && (
                <>
                  <p className="field-hint">
                    {t(
                      "نام کامبو: حروف لاتین، عدد، فاصله و نشانه‌های / . _ - [ ]. نام فعلی قابل فراخوانی پس از تغییر نام عوض می‌شود.",
                    )}
                  </p>
                  <label>
                    {t("توضیح")}
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={2000}
                      rows={3}
                    />
                  </label>
                  <label>
                    {t("استراتژی")}
                    <select
                      aria-label={t("استراتژی")}
                      value={strategy}
                      onChange={(e) => setStrategy(e.target.value)}
                    >
                      {!create && (
                        <option value="">
                          {t("حفظ مقدار فعلی ·")}
                          {combo?.strategy ?? t("نامشخص")}
                        </option>
                      )}
                      <option value="priority">
                        {t("اولویت به‌ترتیب مدل‌ها")}
                      </option>
                      <option value="round-robin">
                        {t("گردش بین مدل‌ها")}
                      </option>
                    </select>
                  </label>
                  {!create && (
                    <label>
                      <input
                        type="checkbox"
                        checked={replaceSteps}
                        onChange={(e) => {
                          setReplaceSteps(e.target.checked);
                          if (!steps.length) setSteps([""]);
                        }}
                      />
                      {t("جایگزینی صریح مدل‌ها و ترتیب مراحل")}
                    </label>
                  )}
                  {replaceSteps && (
                    <fieldset>
                      <legend>{t("مدل‌ها به‌ترتیب اجرا")}</legend>
                      {steps.map((step, i) => (
                        <div className="live-actions" key={i}>
                          <label>
                            {t("مدل مرحلهٔ")}
                            {i + 1}
                            <select
                              aria-label={t("مدل مرحلهٔ {0}", { "0": i + 1 })}
                              value={step}
                              onChange={(e) =>
                                setSteps(
                                  steps.map((old, index) =>
                                    index === i ? e.target.value : old,
                                  ),
                                )
                              }
                              required
                            >
                              <option value="">{t("انتخاب مدل")}</option>
                              {catalog.models
                                .filter((row) => row.status === "available")
                                .map((row) => (
                                  <option key={row.id} value={row.id}>
                                    {row.id}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            className="secondary-button"
                            disabled={i === 0}
                            onClick={() => {
                              const next = [...steps];
                              [next[i - 1], next[i]] = [next[i], next[i - 1]];
                              setSteps(next);
                            }}
                          >
                            {t("بالا")}
                          </button>
                          <button
                            type="button"
                            className="secondary-button"
                            disabled={steps.length === 1}
                            onClick={() =>
                              setSteps(steps.filter((_, index) => index !== i))
                            }
                          >
                            {t("حذف مرحله")}
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={steps.length >= 20}
                        onClick={() => setSteps([...steps, ""])}
                      >
                        {t("افزودن مرحله")}
                      </button>
                    </fieldset>
                  )}
                </>
              )}
              {connection && (
                <>
                  <p dir="ltr">
                    {connection.providerId} / {connection.id}
                  </p>
                  <label>
                    {t("فعال بودن اتصال")}
                    <select
                      aria-label={t("فعال بودن اتصال")}
                      value={active}
                      onChange={(e) => setActive(e.target.value)}
                    >
                      <option value="">{t("بدون تغییر · نامشخص")}</option>
                      <option value="true">{t("فعال")}</option>
                      <option value="false">{t("غیرفعال")}</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={changePriority}
                      onChange={(e) => setChangePriority(e.target.checked)}
                    />
                    {t("تغییر اولویت")}
                  </label>
                  {changePriority && (
                    <label>
                      {t("اولویت")}
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        step={1}
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        required
                      />
                    </label>
                  )}
                </>
              )}
            </>
          )}
          <button type="submit" className="primary-button">
            {t("بازبینی تغییرات")}
          </button>
        </form>
      )}
      {busy && (
        <p role="status">
          {t("در حال ثبت روی درگاه؛ پنجره تا دریافت نتیجه باز می‌ماند…")}
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}
      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => dialog.current?.close()}
      >
        {t("بستن بدون ثبت مجدد")}
      </button>
    </Modal>
  );
}
