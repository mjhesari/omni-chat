"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUp, ChevronDown, Folder, Laptop, LoaderCircle, Plus, RefreshCw, Settings2 } from "lucide-react";
import { PROTOCOL, type GatewayView, type WorkspaceView } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { connectionAdapter } from "@/lib/adapters/connection";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
import { loadProjectModels, preferredProjectModel, prepareProjectModel } from "./project-models";

export function ModelTaskPanel({ workspace, previousTaskId, disabled = false, historyLoading = false, managed = false, onChooseProject, onTask }: {
  workspace: WorkspaceView;
  previousTaskId?: string;
  disabled?: boolean;
  historyLoading?: boolean;
  managed?: boolean;
  onChooseProject: () => void;
  onTask: (id: string) => void;
}) {
  const { t } = useI18n(), message = useAgentError();
  const [view, setView] = useState<GatewayView | null>(null);
  const [modelId, setModelId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState("");
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState("");
  const [allowProposals, setAllowProposals] = useState(true);
  const [allowCommands, setAllowCommands] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);

  function acceptView(next: GatewayView) {
    setView(next);
    setModelId((old) => preferredProjectModel(next, old));
    if (next.configured && next.targets.length) setError("");
  }
  async function refresh(signal: AbortSignal) {
    const next = await loadProjectModels(managed, signal);
    if (!signal.aborted) acceptView(next);
    return next;
  }
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    void Promise.resolve().then(() => refresh(c.signal))
      .catch((e) => { if (!c.signal.aborted) setError(message(e)); })
      .finally(() => { if (!c.signal.aborted) setInitializing(false); });
    return () => controller.current?.abort();
    // Initial discovery; changing projects remounts this composer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function action(label: string, fn: (signal: AbortSignal) => Promise<void>) {
    if (pending.current || disabled) return;
    pending.current = true;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(label); setError("");
    try { await fn(c.signal); }
    catch (e) { if (!c.signal.aborted) setError(message(e)); }
    finally {
      pending.current = false;
      if (!c.signal.aborted) { setBusy(""); setInitializing(false); }
    }
  }
  const locked = !!busy || disabled;
  const selected = view?.targets.find((model) => model.id === modelId);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || historyLoading) return;
    void action("prepare", async (signal) => {
      let ready = view?.configured ? view : await refresh(signal);
      if (!ready.configured) {
        setError(t("برای چت، یک اتصال واقعی مدل را در تنظیمات ذخیره کن و دوباره اتصال را بررسی کن.", "Save a live model connection in settings, then reconnect to start chatting."));
        return;
      }
      const chosen = modelId || preferredProjectModel(ready);
      if (!chosen) {
        setError(t("مدل یا کامبویی در فهرست این اتصال موجود نیست. فهرست درگاه را تازه‌سازی کن.", "No models or combos are available for this connection. Refresh the gateway inventory."));
        return;
      }
      if (ready.targets.find((target) => target.id === chosen)?.status !== "verified") setBusy("probe");
      ready = await prepareProjectModel(ready, chosen, signal);
      if (signal.aborted) return;
      acceptView(ready); setModelId(chosen); setBusy("send");
      const receipt = await agentAdapter.command({
        protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId: workspace.id,
        body: { type: "task.start", mode: "read", modelId: chosen, profileRevision: ready.revision!, prompt: prompt.trim(), allowWorkspaceContext: true,
          ...(previousTaskId ? { previousTaskId } : {}),
          ...(allowProposals ? { allowChangeProposals: true } : {}),
          ...(allowCommands && !managed ? { allowCommandProposals: true } : {}),
        },
      }, signal);
      if (!signal.aborted) { setPrompt(""); onTask(receipt.taskId); }
    });
  }
  async function adopt(signal: AbortSignal) {
    const connection = await connectionAdapter.read(signal);
    await agentAdapter.adoptGateway(connection.revision, signal);
    await refresh(signal);
  }
  const status = busy === "probe" ? t("در حال بررسی ابزارهای مدل…", "Checking model tools…")
    : busy === "adopt" && !managed ? t("منتظر تأیید پروفایل در ترمینال…", "Waiting for profile approval in terminal…")
      : busy ? t("در حال آماده‌سازی پیام…", "Preparing your message…")
        : initializing ? t("در حال اتصال به مدل‌های ذخیره‌شده…", "Connecting to saved models…") : "";

  return (
    <section className="project-composer" aria-label={t("ارسال پیام به مدل", "Message the model")}>
      {error && <div className="storage-notice project-composer-error" role="alert"><p>{error}</p><button type="button" className="secondary-button" disabled={locked} onClick={() => void action("refresh", async (signal) => { await refresh(signal); })}>{t("بررسی دوبارهٔ اتصال", "Retry connection")}</button><Link href="/settings/connection">{t("تنظیمات اتصال", "Connection settings")}</Link></div>}
      {!initializing && view && !view.configured && <div className="project-model-setup"><p>{t("اتصال مدل برای این پروژه آماده نیست. اتصال ذخیره‌شده را بررسی کن.", "The model connection is not ready. Check your saved connection.")}</p><button type="button" className="secondary-button" disabled={locked} onClick={() => void action("adopt", adopt)}>{t("استفاده از اتصال ذخیره‌شده", "Use saved connection")}</button><Link className="secondary-button" href="/settings/connection">{t("تنظیمات اتصال", "Connection settings")}</Link></div>}
      <form onSubmit={submit}>
        <div className="project-message-field">
          <button type="button" className="icon-button project-add-context" disabled={locked} onClick={onChooseProject} aria-label={t("انتخاب پروژه", "Choose project")}><Plus size={23} /></button>
          <label htmlFor="agent-prompt" className="sr-only">{t("پیام دربارهٔ پروژه", "Project message")}</label>
          <textarea ref={input} id="agent-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={4000} rows={1} disabled={locked} dir="auto"
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
              event.preventDefault();
              if (event.repeat || locked || historyLoading || !prompt.trim()) return;
              event.currentTarget.form?.requestSubmit();
            }}
            aria-describedby="project-send-help"
            placeholder={t("کاری را توضیح بده یا سؤالی بپرس…", "Describe a task or ask a question…")} />
          <button className="project-send-button icon-button" disabled={locked || historyLoading || !prompt.trim()} aria-label={t("ارسال", "Send")}>
            {busy ? <LoaderCircle size={20} className="spin" /> : <ArrowUp size={20} />}
          </button>
        </div>
        <div className="project-composer-toolbar">
          <span className="project-environment"><Laptop size={18} />{t("این کامپیوتر", "This computer")}</span>
          <button type="button" className="project-project-selector" title={workspace.rootPath ?? workspace.name} disabled={locked} onClick={onChooseProject} aria-label={t("تغییر پروژه", "Change project")}><Folder size={18} /><span dir="auto">{workspace.name}</span><ChevronDown size={13} /></button>
          {workspace.branch && <code className="project-composer-branch" dir="ltr">{workspace.branch}</code>}
          <div className="project-model-control">
            <label htmlFor="agent-model">{t("مدل / کامبو", "Model / combo")}</label>
            <select id="agent-model" aria-label={t("مدل Agent", "Agent model")} dir="ltr" value={modelId} onChange={(event) => { setModelId(event.target.value); setError(""); }} disabled={locked || !view?.targets.length}>
              {!view?.targets.length && <option value="">{initializing ? t("در حال اتصال…", "Connecting…") : t("انتخاب مدل", "Select model")}</option>}
              {view?.targets.map((model) => <option key={model.id} value={model.id}>{model.id}</option>)}
            </select>
          </div>
          <details className="project-model-settings">
            <summary aria-label={t("تنظیمات مدل", "Model settings")}><Settings2 size={18} /><span>{t("تنظیمات مدل", "Model settings")}</span></summary>
            <div className="project-model-settings-panel">
              <label className="agent-checkbox"><input type="checkbox" checked={allowProposals} disabled={locked} onChange={(event) => setAllowProposals(event.target.checked)} />{t("پیشنهاد تغییر فایل", "Suggest file changes")}</label>
              {!managed && <label className="agent-checkbox"><input type="checkbox" checked={allowCommands} disabled={locked} onChange={(event) => setAllowCommands(event.target.checked)} />{t("اجازهٔ پیشنهاد اجرای ایزوله؛ اجرای هر دستور با تأیید جداگانه", "Allow isolated command proposals; each execution requires separate approval")}</label>}
              <div className="agent-task-actions"><button type="button" className="secondary-button" disabled={locked} onClick={() => void action("refresh", async (signal) => { await refresh(signal); })}><RefreshCw size={14} />{t("تازه‌سازی مدل‌ها", "Refresh models")}</button><button type="button" className="secondary-button" disabled={locked} onClick={() => void action("adopt", adopt)}>{t("همگام‌سازی اتصال ذخیره‌شده", "Sync saved connection")}</button></div>
              {selected && <p className="field-hint">{selected.status === "verified" ? t("ابزارهای مدل آماده‌اند.", "Model tools are ready.") : t("ابزارهای این مدل هنگام ارسال بررسی می‌شوند؛ بررسی از سهمیهٔ مدل استفاده می‌کند.", "Model tools will be checked when you send. The check uses model quota.")}</p>}
            </div>
          </details>
        </div>
        <p className="project-send-notice" id="project-send-help">{t("Enter برای ارسال · Shift+Enter برای خط جدید. ", "Enter to send · Shift+Enter for a new line. ")}{t("با ارسال، اجازهٔ فرستادن بخش‌های مجاز کد و زمینهٔ گفت‌وگو به مدل و بررسی ابزار با مصرف سهمیه را می‌دهی. تغییر فایل پس از بازبینی تو اعمال می‌شود.", "Sending allows permitted code and conversation context to reach the model, plus a quota-using tool check if needed. File changes require your review.")}</p>
        {(status || historyLoading) && <p className="project-connection-status" role="status">{status || t("دریافت گفت‌وگوی پروژه…", "Loading project conversation…")}</p>}
      </form>
    </section>
  );
}
