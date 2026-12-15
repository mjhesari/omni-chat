"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, FileDiff, Files, Folder, Laptop, RefreshCw, Square, Unplug, X } from "lucide-react";
import { PROTOCOL, type TaskSnapshot, type WorkspaceView } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
import { ModelTaskPanel } from "./model-task-panel";
import { ProjectChanges } from "./project-changes";
import { ProjectFiles } from "./project-files";
import { MessageContent } from "@/features/chat/message-content";
import { ExecutionReview } from "./execution-review";

export function ProjectChat({ workspace, managed, onRunning, onChooseProject, onCloseProject }: {
  workspace: WorkspaceView; managed: boolean; onRunning: (running: boolean) => void;
  onChooseProject: () => void; onCloseProject: () => void;
}) {
  const { t } = useI18n(), message = useAgentError();
  const [tasks, setTasks] = useState<TaskSnapshot[]>([]);
  const [activeId, setActiveId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activity, setActivity] = useState("");
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<"changes" | "files">("changes");
  const [sending, setSending] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const active = tasks.find((task) => task.taskId === activeId);
  const running = sending || !!active && ["queued", "running"].includes(active.status);
  useEffect(() => { onRunning(running); }, [running, onRunning]);
  useEffect(() => {
    const c = new AbortController();
    void (async () => {
      try {
        const rows = await agentAdapter.tasks(workspace.id, c.signal);
        const snapshots = await Promise.all(rows.filter((row) => row.mode === "read").reverse().map((row) => agentAdapter.task(row.taskId, c.signal)));
        if (c.signal.aborted) return;
        setTasks(snapshots);
        setActiveId(snapshots.at(-1)?.taskId ?? "");
        setLoading(false);
      } catch (e) { if (!c.signal.aborted) { setError(message(e)); setLoading(false); } }
    })();
    return () => c.abort();
    // Remounted for each workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.id]);
  useEffect(() => {
    if (!activeId) return;
    const c = new AbortController();
    function replace(snapshot: TaskSnapshot) {
      setTasks((old) => old.some((task) => task.taskId === activeId) ? old.map((task) => task.taskId === activeId ? snapshot : task) : [...old, snapshot]);
    }
    void (async () => {
      try {
        const snapshot = await agentAdapter.task(activeId, c.signal);
        if (c.signal.aborted) return;
        replace(snapshot); setSending(false); setError("");
        for await (const event of agentAdapter.events(activeId, snapshot.latestSeq, c.signal)) {
          if (c.signal.aborted) return;
          const body = event.body;
          setTasks((old) => old.map((task) => {
            if (task.taskId !== activeId) return task;
            if (body.type === "assistant.delta") return { ...task, answer: (task.answer ?? "") + body.text };
            if (body.type === "task.status") return { ...task, status: body.status };
            if (body.type === "task.completed") return { ...task, status: "completed" };
            return task;
          }));
          if (body.type === "change.proposed") { setInspectorOpen(true); setTab("changes"); }
          if (body.type === "tool.started") setActivity(body.name);
          if (body.type === "tool.completed") setActivity("");
          if (body.type === "task.error") setError(message({ code: body.code }));
          if (["change.proposed", "change.resolved", "execution.updated", "task.status", "task.control"].includes(body.type)) setRevision((n) => n + 1);
          if (body.type === "task.control") replace(await agentAdapter.task(activeId, c.signal));
        }
        if (!c.signal.aborted) { replace(await agentAdapter.task(activeId, c.signal)); setRevision((n) => n + 1); setActivity(""); }
      } catch (e) { if (!c.signal.aborted) { setError(message(e)); setSending(false); } }
    })();
    return () => c.abort();
    // Each event stream belongs to one task and can be reconnected explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, attempt]);
  useEffect(() => {
    if (!active?.canControl) return;
    const c = new AbortController();
    const timer = setInterval(() => {
      void agentAdapter.command({ protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId: workspace.id,
        body: { type: "task.renew-control", taskId: active.taskId, expectedControlRevision: active.controlRevision ?? 0 },
      }, c.signal).catch((e) => { if (!c.signal.aborted) setError(message(e)); });
    }, 20000);
    return () => { clearInterval(timer); c.abort(); };
  }, [active?.taskId, active?.canControl, active?.controlRevision, workspace.id, message]);
  useEffect(() => { if (running) end.current?.scrollIntoView({ block: "nearest" }); }, [active?.answer, running]);
  const labels: Record<string, string> = {
    queued: t("در صف", "Queued"), running: t("در حال کار روی پروژه…", "Working on your project…"), completed: t("پایان پاسخ", "Response complete"),
    cancelled: t("متوقف شد", "Stopped"), interrupted: t("قطع شد", "Interrupted"), failed: t("ناموفق", "Failed"),
  };
  return (
    <div className={"project-workbench project-session" + (inspectorOpen ? " has-inspector" : "")}>
      <section className="project-conversation" aria-label={t("گفت‌وگوی پروژه", "Project conversation")}>
        <header className="project-session-heading">
          <h1>{tasks.length ? t("گفت‌وگوی پروژه", "Project conversation") : t("جلسهٔ جدید", "New session")}</h1>
          <div>
            {activeId && <button className="icon-button" aria-label={t("اتصال دوباره به پاسخ", "Reconnect response")} onClick={() => setAttempt((n) => n + 1)} disabled={sending}><RefreshCw size={17} /></button>}
            <button className="icon-button" aria-label={t("نمایش تغییرات پروژه", "Show project changes")} aria-expanded={inspectorOpen && tab === "changes"} onClick={() => { setInspectorOpen(!(inspectorOpen && tab === "changes")); setTab("changes"); }}><FileDiff size={20} /></button>
            <button className="icon-button" aria-label={t("نمایش فایل‌های پروژه", "Show project files")} aria-expanded={inspectorOpen && tab === "files"} onClick={() => { setInspectorOpen(!(inspectorOpen && tab === "files")); setTab("files"); }}><Folder size={22} /></button>
            <button className="icon-button" disabled={running} aria-label={t("بستن پروژه", "Close project")} onClick={onCloseProject}><Unplug size={18} /></button>
          </div>
        </header>
        {error && <p className="storage-notice" role="alert">{error}</p>}
        <div className="project-messages" aria-busy={loading}>
          {loading ? <p role="status">{t("دریافت گفت‌وگو…", "Loading conversation…")}</p> : !tasks.length ? (
            <div className="project-chat-empty project-session-empty">
              <div className="project-session-card">
                <button className="project-session-folder" title={workspace.rootPath ?? workspace.name} onClick={onChooseProject}>
                  <Folder size={25} /><span><strong dir="auto">{workspace.name}</strong>{workspace.repository && workspace.repository !== workspace.name && <small dir="auto">{workspace.repository}</small>}</span>
                </button>
                <div className="project-session-environment"><Laptop size={21} /><span>{t("این کامپیوتر", "This computer")}</span><span className="agent-dot is-online" /></div>
              </div>
            </div>
          ) : tasks.map((task) => (
            <article className="project-turn" key={task.taskId}>
              <div className="project-user-message"><span>{t("شما", "You")}</span><p dir="auto">{task.prompt}</p></div>
              <div className="project-assistant-message"><header><Bot size={17} /><strong dir="ltr">{task.modelId}</strong><small>{labels[task.status]}</small></header>
                <div className="project-answer-text" dir="auto"><MessageContent content={task.answer || (["queued", "running"].includes(task.status) ? t("در حال بررسی کد…", "Reading the code…") : t("پاسخی ثبت نشده است.", "No response was saved."))} /></div>
                {task.taskId === activeId && running && <p className="project-working" role="status">{activity ? t("در حال استفاده از ابزار: ", "Using tool: ") + activity : labels[task.status]}</p>}
                <Link className="project-task-detail" href={"/agent/" + task.taskId}>{t("جزئیات اجرا و بازیابی", "Task details and recovery")}</Link>
              </div>
            </article>
          ))}
          <div ref={end} />
        </div>
        {running && active && <button className="secondary-button project-stop" onClick={async () => {
          try { await agentAdapter.command({ protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId: workspace.id, body: active.canControl === false ? { type: "task.acquire-control", taskId: active.taskId, expectedControlRevision: active.controlRevision ?? 0 } : { type: "task.cancel", taskId: active.taskId } }, AbortSignal.timeout(15000)); setAttempt((n) => n + 1); }
          catch (e) { setError(message(e)); }
        }}><Square size={13} />{active.canControl === false ? t("گرفتن کنترل پاسخ", "Take control of response") : t("توقف پاسخ", "Stop response")}</button>}
        <ModelTaskPanel workspace={workspace} previousTaskId={activeId || undefined} disabled={running} historyLoading={loading} managed={managed} onChooseProject={onChooseProject} onTask={(id) => { setSending(true); setActiveId(id); setActivity(""); }} />
      </section>
      {inspectorOpen && <aside className="project-inspector" aria-label={t("فایل‌ها و تغییرات پروژه", "Project files and changes")}>
        <button className="icon-button project-inspector-close" aria-label={t("بستن پنل فایل‌ها", "Close file panel")} onClick={() => setInspectorOpen(false)}><X size={17} /></button>
        <div className="project-inspector-tabs" role="tablist" aria-label={t("فایل‌های پروژه", "Project files")} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? "changes" : event.key === "End" ? "files" : tab === "changes" ? "files" : "changes";
          setTab(next); document.getElementById("project-" + next + "-tab")?.focus();
        }}>
          <button id="project-changes-tab" role="tab" tabIndex={tab === "changes" ? 0 : -1} aria-selected={tab === "changes"} aria-controls="project-inspector-panel" onClick={() => setTab("changes")}><FileDiff size={16} />{t("تغییرات", "Changes")}</button>
          <button id="project-files-tab" role="tab" tabIndex={tab === "files" ? 0 : -1} aria-selected={tab === "files"} aria-controls="project-inspector-panel" onClick={() => setTab("files")}><Files size={16} />{t("فایل‌ها", "Files")}</button>
        </div>
        <div id="project-inspector-panel" role="tabpanel" aria-labelledby={tab === "changes" ? "project-changes-tab" : "project-files-tab"}>
          {tab === "changes" && active?.allowCommandProposals && <ExecutionReview taskId={active.taskId} refreshKey={revision} onArtifacts={() => setRevision((n) => n + 1)} />}
          {tab === "changes" ? <ProjectChanges tasks={tasks} refreshKey={revision} managed={managed} onChange={() => setRevision((n) => n + 1)} /> : <ProjectFiles workspaceId={workspace.id} refreshKey={revision} />}
        </div>
      </aside>}
    </div>
  );
}
