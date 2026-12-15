"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FolderOpen, Link2, LoaderCircle, Plus } from "lucide-react";
import type { WorkspaceView } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
import { ProjectChat } from "./project-chat";
import { ProjectFolderPicker } from "./project-folder-picker";
import "./agent.css";

type RecentProject = { name: string; path: string };
const RECENTS = "omnidesk-recent-projects-v1";
export function ProjectsPage() {
  const { t } = useI18n(), message = useAgentError();
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [managed, setManaged] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceView | null>(null);
  const [projectPath, setProjectPath] = useState("");
  const [showOpen, setShowOpen] = useState(false);
  const [showFolders, setShowFolders] = useState(true);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [recents, setRecents] = useState<RecentProject[]>([]);
  const controller = useRef<AbortController | null>(null);
  const browseButton = useRef<HTMLButtonElement>(null);
  const pathInput = useRef<HTMLInputElement>(null);
  async function hydrate(signal: AbortSignal) {
    const session = await agentAdapter.session(signal);
    const workspaces = session.connected ? await agentAdapter.workspaces(signal) : [];
    if (signal.aborted) return;
    setConnected(session.connected); setManaged(session.managed);
    setWorkspace(workspaces[0] ?? null); setReady(true);
  }
  useEffect(() => {
    const c = new AbortController(); controller.current = c;
    void Promise.resolve().then(() => {
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(RECENTS) ?? "[]");
        if (Array.isArray(stored)) setRecents(stored.filter((value): value is RecentProject => value && typeof value.name === "string" && typeof value.path === "string" && value.path.length <= 4096).slice(0, 6));
      } catch {}
      return hydrate(c.signal);
    }).catch((e) => { if (!c.signal.aborted) { setError(message(e)); setReady(true); } });
    return () => controller.current?.abort();
    // Initial session discovery only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function action(fn: (signal: AbortSignal) => Promise<void>) {
    if (busy || running) return;
    controller.current?.abort();
    const c = new AbortController(); controller.current = c;
    setBusy(true); setError("");
    try { await fn(c.signal); }
    catch (e) { if (!c.signal.aborted) setError(message(e)); }
    finally { if (!c.signal.aborted) setBusy(false); }
  }
  function openProject(path: string) {
    void action(async (signal) => {
      await agentAdapter.openProject(path.trim(), signal);
      const workspaces = await agentAdapter.workspaces(signal);
      const selected = workspaces[0];
      if (!selected) throw new Error("missing_workspace");
      setWorkspace(selected); setConnected(true); setManaged(true); setShowOpen(false); setShowFolders(false); setRunning(false); setProjectPath("");
      const recent = { name: selected.name, path: selected.rootPath ?? path.trim() };
      const next = [recent, ...recents.filter((item) => item.path !== recent.path)].slice(0, 6);
      setRecents(next);
      try { localStorage.setItem(RECENTS, JSON.stringify(next)); } catch {}
    });
  }
  function submit(event: FormEvent) { event.preventDefault(); openProject(projectPath); }
  return (
    <div className={"collection-page agent-page project-page" + (connected && workspace && !showOpen ? " project-session-page" : "")}><div className="collection-inner">
      {(!connected || !workspace || showOpen) && <header className="collection-heading">
        <div><h1>{t("پروژه‌ها", "Projects")}</h1><p>{t("پوشهٔ پروژه‌ات را باز کن و با کمک مدل روی کد کار کن.", "Open your project folder and work on the code with your model.")}</p></div>
        {connected && workspace && <button className="secondary-button" disabled={busy || running} onClick={() => { setShowOpen((old) => !old); setShowFolders(true); }}><Plus size={16} />{t("بازگشت به چت", "Back to chat")}</button>}
      </header>}
      {error && <p className="storage-notice" role="alert">{error}</p>}
      {!ready ? <p role="status">{t("دریافت پروژه…", "Loading project…")}</p> : <>
        {(!connected || !workspace || showOpen) && (
          <section className="project-open" aria-labelledby="project-open-heading">
            <div className="project-open-heading"><FolderOpen size={27} /><div><h2 id="project-open-heading">{t("پروژه را از روی کامپیوتر باز کن", "Open a project from your computer")}</h2><p>{t("پوشهٔ پروژه را با مرور مسیرهای سیستم پیدا کن یا مسیر کاملش را وارد کن.", "Browse your system to find the project folder, or enter its full path.")}</p></div></div>
            <form className="project-path-form" onSubmit={submit}>
              <label htmlFor="project-path">{t("مسیر پوشهٔ پروژه", "Project folder path")}</label>
              <div><input ref={pathInput} id="project-path" value={projectPath} onChange={(e) => setProjectPath(e.target.value)} dir="ltr" placeholder="/Users/you/Projects/my-project" autoComplete="off" spellCheck={false} required maxLength={4096} disabled={busy || running} />
                <button ref={browseButton} type="button" className="secondary-button" disabled={busy || running} aria-expanded={showFolders} aria-controls="project-folder-picker" onClick={() => setShowFolders((old) => !old)}><FolderOpen size={17} />{t("مرور پوشه‌ها", "Browse folders")}</button>
                <button className="primary-button" disabled={busy || running || !projectPath.trim()}>{busy ? <LoaderCircle size={17} className="spin" /> : <FolderOpen size={17} />}{busy ? t("در حال باز کردن…", "Opening…") : t("باز کردن پروژه", "Open project")}</button></div>
            </form>
            {showFolders && <ProjectFolderPicker onSelect={(path) => { setProjectPath(path); setShowFolders(false); pathInput.current?.focus(); }} onClose={() => { setShowFolders(false); browseButton.current?.focus(); }} />}
            <p className="field-hint">{t("مسیر باید روی کامپیوتری باشد که OmniDesk در آن اجرا می‌شود. نیازی به وارد کردن مسیر در ترمینال نیست.", "The folder must be on the computer running OmniDesk. No terminal command is needed to select it.")}</p>
            {!!recents.length && <div className="project-recents"><h3>{t("پروژه‌های اخیر", "Recent projects")}</h3><ul>{recents.map((recent) => <li key={recent.path}><button disabled={busy || running} onClick={() => openProject(recent.path)}><FolderOpen size={18} /><span><strong dir="auto">{recent.name}</strong><small dir="ltr">{recent.path}</small></span></button></li>)}</ul></div>}
            {!connected && <details className="project-manual-pair"><summary><Link2 size={14} />{t("اتصال به عامل از پیش اجراشده", "Connect to an existing agent")}</summary>
              <form onSubmit={(event) => { event.preventDefault(); void action(async (signal) => { await agentAdapter.pair(code.trim(), signal); setCode(""); await hydrate(signal); }); }}>
                <label htmlFor="agent-code">{t("کد اتصال یک‌بارمصرف", "One-use pairing code")}</label><input id="agent-code" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" maxLength={128} required disabled={busy} />
                <button className="secondary-button" disabled={busy || !code.trim()}>{t("اتصال عامل", "Connect agent")}</button>
              </form>
            </details>}
          </section>
        )}
        {connected && workspace && !showOpen && <ProjectChat key={workspace.id} workspace={workspace} managed={managed} onRunning={setRunning}
          onChooseProject={() => { setShowOpen(true); setShowFolders(true); }}
          onCloseProject={() => void action(async (signal) => { await agentAdapter.disconnect(signal); setConnected(false); setWorkspace(null); setShowFolders(true); setRunning(false); })}
        />}
      </>}
    </div></div>
  );
}
