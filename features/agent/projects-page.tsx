"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  FileCode2,
  Folder,
  FolderOpen,
  Link2,
  LoaderCircle,
  PlugZap,
  Search,
  ShieldCheck,
  Unplug,
} from "lucide-react";
import {
  PROTOCOL,
  type TreeEntry,
  type WorkspaceView,
} from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import "./agent.css";
import { useAgentError } from "./use-agent-error";
import { ModelTaskPanel } from "./model-task-panel";
export function ProjectsPage() {
  const { t } = useI18n(),
    message = useAgentError(),
    router = useRouter();
  const [ready, setReady] = useState(false),
    [connected, setConnected] = useState(false),
    [available, setAvailable] = useState(false),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [workspaces, setWorkspaces] = useState<WorkspaceView[]>([]),
    [selected, setSelected] = useState(""),
    [entries, setEntries] = useState<TreeEntry[]>([]),
    [directory, setDirectory] = useState("");
  const [file, setFile] = useState<{ path: string; content: string } | null>(
      null,
    ),
    [query, setQuery] = useState(""),
    [matches, setMatches] = useState<
      { path: string; line: number; text: string }[] | null
    >(null),
    [truncated, setTruncated] = useState(false);
  const [recentTasks, setRecentTasks] = useState<
    { taskId: string; mode: string; status: string }[]
  >([]);
  const taskStatusLabels: Record<string, string> = {
    queued: t("در صف", "Queued"),
    running: t("در حال اجرا", "Running"),
    completed: t("کامل شد", "Completed"),
    failed: t("ناموفق", "Failed"),
    interrupted: t("قطع شد", "Interrupted"),
    cancelled: t("متوقف شد", "Cancelled"),
  };
  const controller = useRef<AbortController | null>(null);
  async function hydrate(signal: AbortSignal) {
    const session = await agentAdapter.session(signal);
    setConnected(session.connected);
    setAvailable(session.available);
    if (session.connected) {
      const values = await agentAdapter.workspaces(signal);
      setWorkspaces(values);
      if (values[0]) {
        setSelected(values[0].id);
        setEntries(await agentAdapter.tree(values[0].id, "", signal));
        setDirectory("");
        setRecentTasks(await agentAdapter.tasks(values[0].id, signal));
      }
    }
    setReady(true);
  }
  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    void Promise.resolve()
      .then(() => hydrate(request.signal))
      .catch((e) => {
        if (!request.signal.aborted) {
          setError(message(e));
          if (
            e &&
            typeof e === "object" &&
            "code" in e &&
            e.code === "unauthorized"
          )
            setConnected(false);
          setReady(true);
        }
      });
    return () => controller.current?.abort(); /* initial hydrate only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function action(fn: (signal: AbortSignal) => Promise<void>) {
    if (busy) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setError("");
    try {
      await fn(request.signal);
    } catch (e) {
      if (!request.signal.aborted) {
        setError(message(e));
        if (
          e &&
          typeof e === "object" &&
          "code" in e &&
          e.code === "unauthorized"
        ) {
          setConnected(false);
          setEntries([]);
          setFile(null);
          setMatches(null);
        }
      }
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  async function pair(event: FormEvent) {
    event.preventDefault();
    await action(async (signal) => {
      await agentAdapter.pair(code.trim(), signal);
      setCode("");
      await hydrate(signal);
    });
  }
  function open(entry: TreeEntry) {
    void action(async (signal) => {
      if (entry.kind === "directory") {
        setEntries(await agentAdapter.tree(selected, entry.path, signal));
        setDirectory(entry.path);
        setFile(null);
        setMatches(null);
      } else setFile(await agentAdapter.file(selected, entry.path, signal));
    });
  }
  return (
    <div className="collection-page agent-page">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <h1>{t("پروژه‌های محلی", "Local projects")}</h1>
            <p>
              {t(
                "یک فضای کاری مشخص، با اتصال مستقیم به کامپیوتر خودت.",
                "One selected workspace, connected to your own computer.",
              )}
            </p>
          </div>
          <span className="agent-scope">
            <ShieldCheck size={16} />
            {t(
              "خواندن و پیشنهادهای قابل بازبینی",
              "Read and reviewable proposals",
            )}
          </span>
        </header>
        {error && (
          <p className="storage-notice" role="alert">
            {error}
          </p>
        )}
        {!ready ? (
          <p role="status">
            {t("در حال بررسی اتصال…", "Checking connection…")}
          </p>
        ) : !connected ? (
          <section className="agent-connect">
            <div className="agent-connect-intro">
              <span className="agent-large-icon">
                <Link2 size={28} />
              </span>
              <h2>{t("این مرورگر را جفت‌سازی کن", "Pair this browser")}</h2>
              <p>
                {t(
                  "Runtime را در ترمینال اجرا کن، فضای کاری را انتخاب کن و کد یک‌بارمصرف را اینجا وارد کن. سپس درخواست این مرورگر را همان‌جا تأیید کن.",
                  "Start the runtime in your terminal, select a workspace and enter its one-use code here. Then approve this browser in that terminal.",
                )}
              </p>
              <details className="agent-setup">
                <summary>
                  {t("راهنمای اجرای Local Agent", "Start the Local Agent")}
                </summary>
                <p>
                  {t(
                    "در پوشهٔ OmniDesk اجرا کن؛ مسیر Workspace و Origin مرورگر را جایگزین کن. سپس REGISTER و هنگام اتصال APPROVE را در ترمینال وارد کن.",
                    "Run from the OmniDesk directory; replace the workspace path and browser origin. Type REGISTER, then APPROVE when pairing.",
                  )}
                </p>
                <pre
                  dir="ltr"
                  tabIndex={0}
                  role="region"
                  aria-label={t("دستورهای راه‌اندازی", "Setup commands")}
                >
                  <code>
                    {
                      'npm run build:agent\nnpm run agent -- --workspace "/path/to/project" --origin "http://127.0.0.1:3011"'
                    }
                  </code>
                </pre>
                <p>
                  {t(
                    "Node 26.5.1 یا جدیدتر در شاخهٔ 26 و کامپایلر C روی macOS یا Linux لازم است. آدرس باید دقیقاً با نوار آدرس مرورگر یکی باشد.",
                    "Requires Node 26.5.1 or newer in the 26 series and a C compiler on macOS or Linux. The origin must exactly match your browser address.",
                  )}
                </p>
              </details>
              <p className="agent-status">
                <span
                  className={available ? "agent-dot is-online" : "agent-dot"}
                />
                {available
                  ? t("Runtime شناسایی شد", "Runtime discovered")
                  : t(
                      "Runtime هنوز اجرا نشده است",
                      "Runtime has not been started",
                    )}
              </p>
            </div>
            <form onSubmit={pair} className="agent-pair-form">
              <label htmlFor="agent-code">
                {t("کد اتصال یک‌بارمصرف", "One-use pairing code")}
              </label>
              <input
                id="agent-code"
                type="password"
                autoComplete="off"
                maxLength={128}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                dir="ltr"
                disabled={busy}
              />
              <p className="field-hint">
                {t(
                  "کد فقط پنج دقیقه معتبر است و در مرورگر ذخیره نمی‌شود.",
                  "The code expires in five minutes and is not saved in this browser.",
                )}
              </p>
              <button
                className="primary-button"
                disabled={busy || !code.trim()}
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <PlugZap size={16} />
                )}{" "}
                {busy
                  ? t(
                      "منتظر تأیید در ترمینال…",
                      "Waiting for terminal approval…",
                    )
                  : t("جفت‌سازی مرورگر", "Pair browser")}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void action(hydrate)}
              >
                {t("بررسی دوباره", "Check again")}
              </button>
            </form>
          </section>
        ) : (
          <>
            <div className="agent-project-strip">
              <FolderOpen size={24} />
              <div>
                <strong dir="auto">
                  {workspaces.find((w) => w.id === selected)?.name}
                </strong>
                <p>
                  {t(
                    "فضای کاری تأییدشده در Runtime محلی",
                    "Workspace approved in your local runtime",
                  )}
                </p>
              </div>
              <div className="agent-strip-actions">
                <button
                  className="primary-button"
                  disabled={busy || !selected}
                  onClick={() =>
                    void action(async (signal) => {
                      const receipt = await agentAdapter.command(
                        {
                          protocol: PROTOCOL,
                          commandId: crypto.randomUUID(),
                          workspaceId: selected,
                          body: { type: "task.start", mode: "inspect" },
                        },
                        signal,
                      );
                      router.push("/agent/" + receipt.taskId);
                    })
                  }
                >
                  {t("بررسی ساختار پروژه", "Inspect project structure")}
                </button>
                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() =>
                    void action(async (signal) => {
                      await agentAdapter.disconnect(signal);
                      setConnected(false);
                      setWorkspaces([]);
                      setEntries([]);
                      setFile(null);
                      setMatches(null);
                    })
                  }
                >
                  <Unplug size={15} />
                  {t("قطع اتصال", "Disconnect")}
                </button>
              </div>
            </div>
            <section className="agent-recent-tasks">
              <div className="agent-task-actions">
                <h2>
                  {t("کارهای مشترک وب و IDE", "Shared Web and IDE tasks")}
                </h2>
                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() =>
                    void action(async (signal) =>
                      setRecentTasks(
                        await agentAdapter.tasks(selected, signal),
                      ),
                    )
                  }
                >
                  {t("تازه‌سازی", "Refresh")}
                </button>
              </div>
              {recentTasks.length ? (
                <ul>
                  {recentTasks.map((task) => (
                    <li key={task.taskId}>
                      <button
                        className="secondary-button"
                        onClick={() => router.push("/agent/" + task.taskId)}
                      >
                        <code>{task.taskId.slice(0, 8)}</code> ·{" "}
                        {task.mode === "read"
                          ? t("پاسخ پروژه", "Project answer")
                          : t("بررسی ساختار", "Inspection")}{" "}
                        · {taskStatusLabels[task.status] ?? task.status}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t("هنوز کاری ثبت نشده است.", "No saved tasks yet.")}</p>
              )}
            </section>
            <ModelTaskPanel
              workspaceId={selected}
              onTask={(id) => router.push("/agent/" + id)}
            />
            <form
              className="agent-search"
              onSubmit={(event) => {
                event.preventDefault();
                void action(async (signal) => {
                  const result = await agentAdapter.search(
                    selected,
                    query.trim(),
                    signal,
                  );
                  setMatches(result.matches);
                  setTruncated(result.truncated);
                  setFile(null);
                });
              }}
            >
              <Search size={18} />
              <label className="sr-only" htmlFor="agent-search">
                {t("جستجو در کد پروژه", "Search project code")}
              </label>
              <input
                id="agent-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={120}
                placeholder={t(
                  "جستجوی متن در فایل‌های مجاز…",
                  "Search text in allowed files…",
                )}
                required
              />
              <button
                className="secondary-button"
                disabled={busy || !query.trim()}
              >
                {t("جستجو", "Search")}
              </button>
            </form>
            <div className="agent-browser">
              <section
                className="agent-tree"
                aria-label={t("فایل‌های فضای کاری", "Workspace files")}
              >
                <header>
                  <span dir="ltr">{directory || "/"}</span>
                  <button
                    className="icon-button"
                    aria-label={t("پوشهٔ بالاتر", "Parent folder")}
                    disabled={busy || !directory}
                    onClick={() =>
                      void action(async (signal) => {
                        const parent = directory
                          .split("/")
                          .slice(0, -1)
                          .join("/");
                        setEntries(
                          await agentAdapter.tree(selected, parent, signal),
                        );
                        setDirectory(parent);
                      })
                    }
                  >
                    <ArrowUp size={17} />
                  </button>
                </header>
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.path}>
                      <button disabled={busy} onClick={() => open(entry)}>
                        {entry.kind === "directory" ? (
                          <Folder size={17} />
                        ) : (
                          <FileCode2 size={17} />
                        )}
                        <bdi>{entry.name}</bdi>
                      </button>
                    </li>
                  ))}
                </ul>
                {entries.length === 0 && (
                  <p>
                    {t(
                      "فایل مجازی برای نمایش نیست.",
                      "No allowed files to display.",
                    )}
                  </p>
                )}
              </section>
              <section
                className="agent-file"
                aria-label={t("پیش‌نمایش فایل", "File preview")}
              >
                {file ? (
                  <>
                    <h2 dir="ltr">{file.path}</h2>
                    <pre tabIndex={0}>
                      {file.content ||
                        t("فایل خالی است.", "This file is empty.")}
                    </pre>
                  </>
                ) : matches ? (
                  <>
                    <h2>{t("نتیجهٔ جستجو", "Search results")}</h2>
                    {matches.length === 0 && (
                      <p>{t("نتیجه‌ای پیدا نشد.", "No matches found.")}</p>
                    )}
                    {matches.map((row, index) => (
                      <button
                        className="agent-match"
                        key={index}
                        onClick={() =>
                          open({ path: row.path, name: row.path, kind: "file" })
                        }
                        disabled={busy}
                      >
                        <strong dir="ltr">
                          {row.path}:{row.line}
                        </strong>
                        <code dir="ltr">{row.text}</code>
                      </button>
                    ))}
                    {truncated && (
                      <p>
                        {t(
                          "نتیجه‌ها به سقف این بررسی رسیده‌اند. جستجو را محدودتر کن.",
                          "Results reached the inspection limit. Narrow your search.",
                        )}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="agent-preview-empty">
                    <FileCode2 size={32} />
                    <h2>{t("فایلی را انتخاب کن", "Select a file")}</h2>
                    <p>
                      {t(
                        "فایل‌های حساس، پیوندها و فایل‌های بزرگ در دسترس این نشست نیستند.",
                        "Sensitive files, links and oversized files are excluded from this session.",
                      )}
                    </p>
                  </div>
                )}
              </section>
            </div>
            <p className="field-hint">
              {t(
                "این مرحله فقط فایل‌ها را می‌خواند و ساختار را بررسی می‌کند؛ از مدل هوش مصنوعی استفاده نمی‌کند.",
                "This stage reads files and inspects structure. It does not use an AI model.",
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
