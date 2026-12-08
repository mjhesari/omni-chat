"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleHelp, CircleX, Play, Square } from "lucide-react";
import type { CatalogModel } from "@/lib/types/catalog";
import type {
  ComboPreviewScenario,
  ComboPreviewStep,
  ComboRecord,
} from "@/lib/types/combo";
import { prototypeWorkspace } from "@/lib/adapters/prototype";

export function RoutePreview({
  combo,
  models,
}: {
  combo: ComboRecord;
  models: CatalogModel[];
}) {
  const { locale, t } = useI18n();

  const [scenario, setScenario] = useState<ComboPreviewScenario>("primary");
  const [steps, setSteps] = useState<ComboPreviewStep[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const running = useRef<AbortController | null>(null);
  const availableMembers =
    Boolean(combo.modelRefs?.length) &&
    combo.modelRefs!.every((id) =>
      models.some((model) => model.id === id && model.status === "available"),
    );
  const supported =
    availableMembers &&
    ["fallback", "priority", "round-robin"].includes(combo.strategy ?? "");

  useEffect(
    () => () => {
      const controller = running.current;
      running.current = null;
      controller?.abort();
    },
    [],
  );

  function cancel() {
    running.current?.abort();
    running.current = null;
    setLoading(false);
    setSteps([]);
    setError("");
  }
  async function run() {
    if (running.current || !supported) return;
    const controller = new AbortController();
    running.current = controller;
    setLoading(true);
    setSteps([]);
    setError("");
    try {
      const result = await prototypeWorkspace.previewRoute(
        combo,
        scenario,
        controller.signal,
      );
      if (running.current === controller && !controller.signal.aborted)
        setSteps(result);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : "پیش‌نمایش نمونه آماده نشد.",
        );
    } finally {
      if (running.current === controller) {
        running.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <section
      className="combo-route-preview"
      aria-labelledby="combo-preview-title"
    >
      <div className="combo-preview-heading">
        <h3 id="combo-preview-title">{t("پیش‌نمایش مسیر · Mock")}</h3>
        <span className="sample-tag">{t("نمونهٔ آموزشی")}</span>
      </div>
      <p className="field-hint">
        {t(
          "این نمایش از پیش تعریف شده است؛ route trace یک درخواست واقعی نیست و در Gateway یا چت اجرا نمی‌شود.",
        )}
      </p>
      {supported ? (
        <>
          <div className="combo-preview-controls">
            <label>
              {t("سناریوی نمونه")}
              <select
                aria-label={t("سناریوی مسیر نمونه")}
                value={scenario}
                disabled={loading}
                onChange={(event) => {
                  setScenario(event.target.value as ComboPreviewScenario);
                  setSteps([]);
                }}
              >
                <option value="primary">{t("موفقیت عضو اول در مثال")}</option>
                {combo.strategy === "fallback" &&
                  (combo.modelRefs?.length ?? 0) > 1 && (
                    <option value="fallback">
                      {t("شکست عضو اول و fallback نمونه")}
                    </option>
                  )}
              </select>
            </label>
            {loading ? (
              <button
                type="button"
                className="secondary-button"
                onClick={cancel}
              >
                <Square size={14} aria-hidden="true" />
                {t("لغو پیش‌نمایش")}
              </button>
            ) : (
              <button
                type="button"
                className="secondary-button"
                onClick={() => void run()}
              >
                <Play size={14} aria-hidden="true" />
                {t("اجرای نمونهٔ مسیر")}
              </button>
            )}
          </div>
          {loading && (
            <p className="combo-preview-progress" role="status">
              {t("در حال آماده‌سازی مثال؛ بدون ارسال درخواست…")}
            </p>
          )}
          {steps.length > 0 && (
            <ol
              className="combo-preview-steps"
              aria-label={t("قدم‌های فرضی مسیر؛ Mock")}
            >
              {steps.map((step, index) => {
                const model = models.find((item) => item.id === step.modelId);
                const Icon =
                  step.result === "succeeded"
                    ? CircleCheck
                    : step.result === "failed"
                      ? CircleX
                      : CircleHelp;
                return (
                  <li
                    className={`preview-step-${step.result}`}
                    key={step.modelId}
                  >
                    <span className="preview-step-number">
                      {(index + 1).toLocaleString(locale)}
                    </span>
                    <div>
                      <strong dir="ltr">
                        {model?.displayName ?? step.modelId}
                      </strong>
                      <span>
                        <Icon size={14} aria-hidden="true" />
                        {step.result === "succeeded"
                          ? t("موفق در مثال")
                          : step.result === "failed"
                            ? t("شکست ساختگی در مثال")
                            : t("در این مثال استفاده نشد")}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {error && (
            <p className="inline-error" role="alert">
              {t(error)}
            </p>
          )}
        </>
      ) : (
        <div className="combo-route-unknown">
          <CircleHelp size={21} aria-hidden="true" />
          <p>
            {t(
              "پیش‌نمایش در دسترس نیست؛ strategy نامشخص است یا اعضای در دسترس نمونه برای آن موجود نیستند. مسیر را حدس نمی‌زنیم.",
            )}
          </p>
        </div>
      )}
      {combo.strategy === "round-robin" && (
        <p className="field-hint">
          {t(
            "این مثال فقط عضو اول را نشان می‌دهد؛ گردش واقعی بین درخواست‌ها پیاده‌سازی نشده است.",
          )}
        </p>
      )}
    </section>
  );
}
