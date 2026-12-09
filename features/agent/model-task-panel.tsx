"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  BrainCircuit,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { PROTOCOL, type GatewayView } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { connectionAdapter } from "@/lib/adapters/connection";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
export function ModelTaskPanel({
  workspaceId,
  onTask,
}: {
  workspaceId: string;
  onTask: (id: string) => void;
}) {
  const { t, number } = useI18n(),
    message = useAgentError();
  const [view, setView] = useState<GatewayView | null>(null),
    [modelId, setModelId] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [prompt, setPrompt] = useState(""),
    [probeConsent, setProbeConsent] = useState(false),
    [contextConsent, setContextConsent] = useState(false);
  const [operatorId, setOperatorId] = useState(""),
    [operatorConsent, setOperatorConsent] = useState(false);
  const [allowProposals, setAllowProposals] = useState(false);
  const [allowCommands, setAllowCommands] = useState(false);
  const controller = useRef<AbortController | null>(null);
  async function refresh(signal: AbortSignal) {
    const next = await agentAdapter.gateway(signal);
    setView(next);
    setModelId((old) =>
      next.targets.some((x) => x.id === old)
        ? old
        : (next.targets.find((x) => x.status === "verified")?.id ??
          next.targets.find((x) => x.kind === "model")?.id ??
          next.targets[0]?.id ??
          ""),
    );
  }
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    void Promise.resolve()
      .then(() => refresh(c.signal))
      .catch((e) => {
        if (!c.signal.aborted) setError(message(e));
      });
    return () => controller.current?.abort(); /* initial model discovery only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function action(
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) {
    if (busy) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(label);
    setError("");
    try {
      await fn(c.signal);
    } catch (e) {
      if (!c.signal.aborted) setError(message(e));
    } finally {
      if (!c.signal.aborted) setBusy("");
    }
  }
  const selected = view?.targets.find((x) => x.id === modelId);
  const labels = {
    verified: t("ابزارها تأیید شده", "Tools verified"),
    unknown: t("نیازمند آزمون ابزار", "Tool check required"),
    unsupported: t(
      "آزمون ناموفق؛ دوباره بررسی کنید",
      "Check failed; retry explicitly",
    ),
    combo_blocked: t("کامبو؛ اجرای ابزار غیرفعال", "Combo; tools disabled"),
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!view?.revision || !contextConsent) return;
    void action("task", async (signal) => {
      const receipt = await agentAdapter.command(
        {
          protocol: PROTOCOL,
          commandId: crypto.randomUUID(),
          workspaceId,
          body: {
            type: "task.start",
            mode: "read",
            modelId,
            profileRevision: view.revision!,
            prompt: prompt.trim(),
            allowWorkspaceContext: true,
            ...(allowProposals ? { allowChangeProposals: true } : {}),
            ...(allowCommands ? { allowCommandProposals: true } : {}),
          },
        },
        signal,
      );
      onTask(receipt.taskId);
    });
  }
  return (
    <section
      className="agent-model-panel"
      aria-labelledby="agent-model-heading"
    >
      <header>
        <div className="agent-model-title">
          <BrainCircuit size={22} />
          <div>
            <h2 id="agent-model-heading">
              {t("از پروژه‌ات بپرس", "Ask your project")}
            </h2>
            <p>
              {t(
                "پاسخ با مدل OmniRoute و ابزارهای فقط‌خواندنی همین فضای کاری.",
                "An OmniRoute answer using read-only tools in this workspace.",
              )}
            </p>
          </div>
        </div>
        <button
          className="icon-button"
          aria-label={t("تازه‌سازی مدل‌های Agent", "Refresh Agent models")}
          disabled={!!busy}
          onClick={() => void action("refresh", refresh)}
        >
          <RefreshCw size={17} />
        </button>
      </header>
      {error && (
        <p className="storage-notice" role="alert">
          {error}
        </p>
      )}
      {!view ? (
        <p role="status">{t("دریافت مدل‌ها…", "Loading models…")}</p>
      ) : !view.configured ? (
        <div className="agent-model-adopt">
          <p>
            {t(
              "اتصال ذخیره‌شدهٔ OmniRoute را با Runtime به اشتراک بگذار. پس از تأیید در ترمینال، برنامه و Agent از یک پروفایل خصوصی استفاده می‌کنند و ذخیرهٔ تنظیمات اتصال هم به تأیید محلی نیاز دارد.",
              "Share the saved OmniRoute connection with the runtime. After terminal approval, the app and Agent use one private profile; future connection saves also require local approval.",
            )}
          </p>
          <button
            className="secondary-button"
            disabled={!!busy}
            onClick={() =>
              void action("adopt", async (signal) => {
                const connection = await connectionAdapter.read(signal);
                await agentAdapter.adoptGateway(connection.revision, signal);
                await refresh(signal);
              })
            }
          >
            {busy === "adopt"
              ? t(
                  "منتظر تأیید پروفایل در ترمینال…",
                  "Waiting for profile approval in terminal…",
                )
              : t(
                  "فعال‌کردن اتصال مشترک Agent",
                  "Enable shared Agent connection",
                )}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="agent-model-form">
          <label className="agent-context-consent">
            <input
              type="checkbox"
              checked={allowProposals}
              disabled={!!busy}
              onChange={(e) => setAllowProposals(e.target.checked)}
            />
            {t(
              "اجازهٔ ساخت پیشنهاد تغییر فایل؛ اعمال فقط پس از بازبینی و تأیید جداگانه",
              "Allow file-change proposals; applying requires separate review and approval",
            )}
          </label>
          <label className="agent-context-consent">
            <input
              type="checkbox"
              checked={allowCommands}
              disabled={!!busy}
              onChange={(e) => setAllowCommands(e.target.checked)}
            />
            {t(
              "اجازهٔ پیشنهاد تست/build در کانتینر؛ اجرای واقعی نیازمند تأیید جداگانه است",
              "Allow isolated test/build proposals; execution requires separate approval",
            )}
          </label>
          <div className="agent-model-selection">
            <div>
              <label htmlFor="agent-model">
                {t("مدل Agent", "Agent model")}
              </label>
              <select
                id="agent-model"
                value={modelId}
                disabled={!!busy}
                onChange={(e) => {
                  setModelId(e.target.value);
                  setProbeConsent(false);
                }}
              >
                {view.targets.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.id} · {labels[model.status]}
                  </option>
                ))}
              </select>
            </div>
            <span className="agent-model-capability">
              <ShieldCheck size={16} />
              {selected
                ? labels[selected.status]
                : t("مدلی در دسترس نیست", "No models available")}
            </span>
          </div>
          {selected?.kind === "model" && (
            <div className="agent-model-probe">
              <label className="agent-checkbox">
                <input
                  type="checkbox"
                  checked={probeConsent}
                  disabled={!!busy}
                  onChange={(e) => setProbeConsent(e.target.checked)}
                />
                <span>
                  {t(
                    "آزمون کوچک ابزار با متن ساختگی و مصرف سهمیهٔ مدل را تأیید می‌کنم. فایل پروژه ارسال نمی‌شود.",
                    "I approve a small tool check using synthetic text and model quota. No project file is sent.",
                  )}
                </span>
              </label>
              <button
                type="button"
                className="secondary-button"
                disabled={!!busy || !probeConsent}
                onClick={() =>
                  void action("probe", async (signal) => {
                    await agentAdapter.probeModel(
                      modelId,
                      view.revision!,
                      signal,
                    );
                    setProbeConsent(false);
                    await refresh(signal);
                  })
                }
              >
                {busy === "probe"
                  ? t("در حال آزمون ابزار…", "Checking tools…")
                  : t("آزمون قابلیت ابزار", "Check tool support")}
              </button>
            </div>
          )}
          {selected?.kind === "combo" && (
            <p className="field-hint">
              {t(
                "پشتیبانی همهٔ مسیرهای جایگزین این کامبو اثبات نشده است؛ یک مدل مستقل را در فهرست عمومی OmniRoute فعال کن.",
                "Tool support across every combo fallback is unproven. Enable an independent model in OmniRoute’s public inventory.",
              )}
            </p>
          )}
          <details className="agent-operator-model">
            <summary>
              {t("مدل مستقل در فهرست نیست؟", "Independent model missing?")}
            </summary>
            <p className="field-hint">
              {t(
                "شناسهٔ دقیق را وارد کن. Runtime وجود آن را در فهرست مدیریتی OmniRoute بررسی می‌کند و پیش از آزمون و اجازهٔ اجرای آن، تأیید ترمینال می‌خواهد. کامبوها پذیرفته نمی‌شوند.",
                "Enter the exact ID. The runtime checks OmniRoute’s management inventory and requires terminal approval before testing and allowing it. Combos are not accepted.",
              )}
            </p>
            <label htmlFor="agent-operator-model">
              {t("شناسهٔ مدل مستقل", "Independent model ID")}
            </label>
            <input
              id="agent-operator-model"
              dir="ltr"
              maxLength={500}
              value={operatorId}
              onChange={(e) => setOperatorId(e.target.value)}
              disabled={!!busy}
              placeholder="provider/model"
            />
            <label className="agent-checkbox">
              <input
                type="checkbox"
                checked={operatorConsent}
                disabled={!!busy}
                onChange={(e) => setOperatorConsent(e.target.checked)}
              />
              <span>
                {t(
                  "آزمون با مصرف سهمیه و اجازهٔ استفاده از همین مدل مستقل با تأیید محلی را می‌پذیرم.",
                  "I approve the quota-using check and locally confirmed use of this exact independent model.",
                )}
              </span>
            </label>
            <button
              type="button"
              className="secondary-button"
              disabled={!!busy || !operatorId.trim() || !operatorConsent}
              onClick={() =>
                void action("operator", async (signal) => {
                  await agentAdapter.probeModel(
                    operatorId.trim(),
                    view.revision!,
                    signal,
                    true,
                  );
                  setModelId(operatorId.trim());
                  setOperatorConsent(false);
                  await refresh(signal);
                })
              }
            >
              {busy === "operator"
                ? t(
                    "منتظر تأیید محلی و آزمون مدل…",
                    "Waiting for local approval and model check…",
                  )
                : t("بررسی و تأیید مدل مستقل", "Verify independent model")}
            </button>
          </details>
          <label htmlFor="agent-prompt">
            {t("پرسش دربارهٔ پروژه", "Project question")}
          </label>
          <textarea
            id="agent-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={4000}
            rows={3}
            disabled={!!busy}
            placeholder={t(
              "مثلاً مسیر ورود کاربر را پیدا کن و توضیح بده.",
              "For example, find and explain the sign-in flow.",
            )}
          />
          <label className="agent-checkbox">
            <input
              type="checkbox"
              checked={contextConsent}
              disabled={!!busy}
              onChange={(e) => setContextConsent(e.target.checked)}
            />
            <span>
              {t(
                "اجازه می‌دهم بخش‌های مجاز و محدود فایل‌های این پروژه برای پاسخ به مدل انتخاب‌شده ارسال شوند. هیچ تغییری در فایل‌ها داده نمی‌شود.",
                "Allow bounded excerpts from permitted project files to be sent to the selected model for this answer. Files remain unchanged.",
              )}
            </span>
          </label>
          <footer>
            <small>
              {t("سقف ورودی: ", "Input limit: ")}
              {number(view.contextCharacters)}
              {t(" نویسه · خروجی هر دور: ", " characters · output per turn: ")}
              {number(view.maxOutputTokens)}
              {t(" توکن", " tokens")}
            </small>
            <button
              className="primary-button"
              disabled={
                !!busy ||
                !prompt.trim() ||
                !contextConsent ||
                selected?.status !== "verified"
              }
            >
              <ArrowUpRight size={17} />
              {allowProposals
                ? t(
                    "شروع کار با پیشنهاد تغییر",
                    "Start task with change proposals",
                  )
                : t("شروع کار فقط‌خواندنی", "Start read-only task")}
            </button>
          </footer>
        </form>
      )}
    </section>
  );
}
