"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RecoveryPanel } from "./recovery-panel";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FolderSearch, RefreshCw, Square } from "lucide-react";
import {
  PROTOCOL,
  type AgentEvent,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
import "./agent.css";
import { ExecutionReview } from "./execution-review";
import { ChangeReview } from "./change-review";
export function AgentTaskPage({ taskId }: { taskId: string }) {
  const { t, number } = useI18n(),
    message = useAgentError();
  const [task, setTask] = useState<TaskSnapshot | null>(null),
    [events, setEvents] = useState<AgentEvent[]>([]),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false);
  const [changesRevision, setChangesRevision] = useState(0);
  const [managed, setManaged] = useState(false);
  const router = useRouter();
  const coveredSeq = useRef(0);
  const lastSeq = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const session = await agentAdapter.session(controller.signal);
        if (!controller.signal.aborted) setManaged(session.managed);
        const snapshot = await agentAdapter.task(taskId, controller.signal);
        coveredSeq.current = snapshot.latestSeq;
        setTask(snapshot);
        setError("");
        for await (const event of agentAdapter.events(
          taskId,
          lastSeq.current,
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          lastSeq.current = event.seq;
          if (
            [
              "change.proposed",
              "change.resolved",
              "execution.updated",
              "task.control",
              "task.checkpoint",
              "task.resumed",
              "task.status",
            ].includes(event.body.type)
          )
            setChangesRevision((n) => n + 1);
          if (event.body.type === "task.control") {
            const snapshot = await agentAdapter.task(taskId, controller.signal);
            if (controller.signal.aborted) return;
            coveredSeq.current = snapshot.latestSeq;
            setTask(snapshot);
          }
          const body = event.body;
          if (event.seq > coveredSeq.current) {
            if (body.type === "assistant.delta")
              setTask((previous) =>
                previous
                  ? { ...previous, answer: (previous.answer ?? "") + body.text }
                  : previous,
              );
            if (body.type === "task.status")
              setTask((previous) =>
                previous ? { ...previous, status: body.status } : previous,
              );
            if (body.type === "task.completed")
              setTask((previous) =>
                previous
                  ? {
                      ...previous,
                      status: "completed",
                      entryCount: body.entryCount,
                      ...(body.inspection ? { inspection: body.inspection } : {}),
                    }
                  : previous,
              );
            if (body.type === "inspection.progress")
              setTask((previous) => previous ? { ...previous, entryCount: body.entryCount } : previous);
          }
          if (body.type === "assistant.delta") continue;
          setEvents((rows) =>
            [...rows.filter((row) => row.seq !== event.seq), event].slice(-300),
          );
        }
        if (!controller.signal.aborted)
          setTask(await agentAdapter.task(taskId, controller.signal));
      } catch (e) {
        if (!controller.signal.aborted) setError(message(e));
      }
    })();
    return () => controller.abort(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, attempt]);
  useEffect(() => {
    if (!task?.canControl) return;
    const c = new AbortController();
    const renew = async () => {
      try {
        await agentAdapter.command(
          {
            protocol: PROTOCOL,
            commandId: crypto.randomUUID(),
            workspaceId: task.workspaceId,
            body: {
              type: "task.renew-control",
              taskId: task.taskId,
              expectedControlRevision: task.controlRevision ?? 0,
            },
          },
          c.signal,
        );
      } catch (e) {
        if (!c.signal.aborted) {
          setError(message(e));
          try {
            setTask(await agentAdapter.task(task.taskId, c.signal));
          } catch {}
        }
      }
    };
    const timer = setInterval(() => void renew(), 20000);
    return () => {
      clearInterval(timer);
      c.abort();
    }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.taskId, task?.canControl, task?.controlRevision]);
  const read = task?.mode === "read";
  const answer = task?.answer ?? "";
  const status = task?.status;
  const running = status === "running" || status === "queued";
  const inspection = task?.inspection;
  const limited = inspection?.truncated === true;
  const failure = events.slice().reverse().find((event) => event.body.type === "task.error");
  const labels = {
    queued: t("در صف", "Queued"),
    running: read
      ? t("در حال پاسخ‌گویی", "Working")
      : t("در حال بررسی", "Inspecting"),
    completed: read
      ? t("پاسخ آماده است", "Answer ready")
      : limited ? t("بررسی محدود انجام شد", "Partial inspection complete") : t("بررسی کامل شد", "Inspection complete"),
    cancelled: t("متوقف شد", "Cancelled"),
    interrupted: t("بررسی قطع شده است", "Interrupted"),
    failed: read
      ? t("اجرای کار ناموفق بود", "Task failed")
      : t("بررسی ناموفق بود", "Inspection failed"),
  };
  function eventLabel(event: AgentEvent) {
    const b = event.body;
    if (b.type === "task.status") return labels[b.status];
    if (b.type === "task.checkpoint")
      return t("checkpoint خواندنی ثبت شد", "Read checkpoint saved");
    if (b.type === "task.resumed")
      return t(
        "تلاش جدید برای ادامه ساخته شد",
        "A continuation attempt was created",
      );
    if (b.type === "execution.updated")
      return t("وضعیت اجرای ایزوله تغییر کرد", "Isolated execution updated");
    if (b.type === "change.proposed")
      return t("پیشنهاد تغییر ثبت شد", "File change proposed");
    if (b.type === "change.resolved")
      return t("وضعیت پیشنهاد تغییر کرد", "File change status updated");
    if (b.type === "task.control")
      return t("کنترل کار تغییر کرد", "Task control changed");
    if (b.type === "task.error") return message({ code: b.code });
    if (b.type === "tool.started")
      return t("شروع ابزار: ", "Tool started: ") + b.name;
    if (b.type === "tool.completed")
      return (
        (b.ok
          ? t("پایان ابزار: ", "Tool finished: ")
          : t("ابزار دسترسی نداشت: ", "Tool access denied: ")) + b.name
      );
    if (b.type === "task.completed")
      return (
        (b.inspection?.truncated ? t("پایان بررسی محدود؛ تعداد موارد: ", "Partial inspection finished; entries: ") : t("پایان بررسی؛ تعداد موارد: ", "Inspection finished; entries: ")) +
        number(b.entryCount)
      );
    if (b.type === "inspection.progress")
      return (
        t("موارد بررسی‌شده: ", "Entries inspected: ") + number(b.entryCount)
      );
    return "";
  }
  return (
    <div className="collection-page agent-page">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <h1>
              {read
                ? t("پاسخ دربارهٔ پروژه", "Project answer")
                : t("بررسی ساختار پروژه", "Inspect project structure")}
            </h1>
            <p>
              {read
                ? t(
                    "پاسخ مدل با ابزارهای محدود همین فضای کاری.",
                    "A model answer using bounded tools in this workspace.",
                  )
                : t(
                    "یک بررسی محلی و فقط‌خواندنی، با رویدادهای قابل بازیابی.",
                    "A local read-only inspection with recoverable progress events.",
                  )}
            </p>
          </div>
          <Link className="secondary-button" href="/projects">
            {t("پروژه‌ها", "Projects")}
          </Link>
        </header>
        {error && (
          <p role="alert" className="storage-notice">
            {error}
          </p>
        )}
        <section className="agent-task-card">
          <span className="agent-large-icon">
            {status === "completed" ? (
              <CheckCircle2 size={30} />
            ) : (
              <FolderSearch size={30} />
            )}
          </span>
          <div role="status">
            <h2>
              {status ? labels[status] : t("دریافت وضعیت…", "Loading status…")}
            </h2>
          </div>
          <p>{t("شناسهٔ بررسی", "Inspection ID")}</p>
          <code className="agent-task-id">{taskId}</code>
          {task?.mode === "inspect" && <p className="field-hint">{t("موارد فهرست‌شده: ", "Entries listed: ") + number(task.entryCount)}</p>}
          {failure?.body.type === "task.error" && <p className="storage-notice" role="alert">{message({ code: failure.body.code })}</p>}
          {task?.mode === "inspect" && status === "failed" && !failure && <p className="field-hint">{t("این اجرای قبلی ناموفق ثبت شده و جزئیات خطا در سابقه‌اش موجود نیست. دریافت دوبارهٔ وضعیت فقط همین سابقه را نشان می‌دهد؛ برای اجرای نسخهٔ اصلاح‌شده، بررسی تازه‌ای شروع کن.", "This earlier run failed without recording error details. Refreshing only replays its history; start a fresh inspection to use the updated scanner.")}</p>}
          <div className="agent-task-actions">
            {task?.mode === "inspect" && !running && <button className="primary-button" disabled={busy} onClick={async () => {
              setBusy(true); setError("");
              try {
                const receipt = await agentAdapter.command({ protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId: task.workspaceId, body: { type: "task.start", mode: "inspect" } }, AbortSignal.timeout(15000));
                router.push("/agent/" + receipt.taskId);
              } catch (e) { setError(message(e)); } finally { setBusy(false); }
            }}>{t("بررسی تازهٔ ساختار", "Start fresh inspection")}</button>}
            <button
              className="secondary-button"
              onClick={() => {
                lastSeq.current = 0;
                setAttempt((n) => n + 1);
              }}
            >
              <RefreshCw size={16} />
              {t("دریافت دوبارهٔ وضعیت", "Refresh status")}
            </button>
            {(running || task?.canControl === false) && task && (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const request = new AbortController();
                  try {
                    const takingControl = task.canControl === false;
                    if (
                      takingControl &&
                      !window.confirm(
                        t(
                          "کنترل این کار را از رابط دیگر بگیری؟",
                          "Take control of this task from the other client?",
                        ),
                      )
                    )
                      return;
                    await agentAdapter.command(
                      {
                        protocol: PROTOCOL,
                        commandId: crypto.randomUUID(),
                        workspaceId: task.workspaceId,
                        body: takingControl
                          ? {
                              type: "task.acquire-control",
                              taskId,
                              expectedControlRevision:
                                task.controlRevision ?? 0,
                            }
                          : { type: "task.cancel", taskId },
                      },
                      request.signal,
                    );
                    setAttempt((n) => n + 1);
                  } catch (e) {
                    setError(message(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Square size={15} />
                {task.canControl === false
                  ? t("گرفتن کنترل کار", "Take control")
                  : t("توقف کار", "Cancel task")}
              </button>
            )}
          </div>
        </section>
        {inspection && <section className="agent-inspection-summary" aria-label={t("نتیجهٔ بررسی ساختار", "Inspection results")}>
          <h2>{t("نتیجهٔ بررسی ساختار", "Inspection results")}</h2>
          <dl>
            <div><dt>{t("فایل‌های شناسایی‌شده", "Files found")}</dt><dd>{number(inspection.files)}</dd></div>
            <div><dt>{t("پوشه‌های شناسایی‌شده", "Directories found")}</dt><dd>{number(inspection.directories)}</dd></div>
            <div><dt>{t("پوشه‌های ناقص یا ردشده", "Incomplete or skipped directories")}</dt><dd>{number(inspection.skippedDirectories)}</dd></div>
          </dl>
          {limited ? <p className="storage-notice" role="status">{t("بخشی از ساختار بررسی شد؛ نتیجه شامل همهٔ فایل‌ها نیست.", "Only part of the structure was inspected; this result does not cover every file.")}{inspection.limits.length > 0 && " " + t("محدودیت: ", "Limit: ") + inspection.limits.map((limit) => ({ entries: t("تعداد موارد", "Entry count"), directories: t("تعداد پوشه‌ها", "Directory count"), depth: t("عمق پوشه‌ها", "Directory depth"), time: t("زمان بررسی", "Time budget") })[limit]).join(t("، ", ", "))}</p> : <p>{t("ساختار قابل‌دسترسی در محدودهٔ همین پروژه فهرست شد.", "The accessible structure within this project was listed.")}</p>}
          {!!inspection.skipped.length && <details><summary>{t("مسیرهای بررسی‌نشده", "Uninspected locations")}</summary><ul>{inspection.skipped.map((skip, index) => <li key={skip.path + index}><code dir="ltr">{skip.path}</code><span>{message({ code: skip.code })}</span></li>)}</ul>{inspection.skippedDirectories > inspection.skipped.length && <p className="field-hint">{t("فقط بخشی از مسیرهای بررسی‌نشده نمایش داده می‌شود.", "Only a sample of uninspected locations is shown.")}</p>}</details>}
        </section>}
        <section
          className="agent-timeline"
          aria-label={t("رویدادهای بررسی", "Inspection activity")}
        >
          <h2>{t("روند بررسی", "Inspection activity")}</h2>
          <ol>
            {events
              .filter((event) => event.body.type !== "assistant.delta")
              .map((event) => (
                <li key={event.seq}>
                  <span className={"agent-dot " + (event.body.type === "task.error" || event.body.type === "task.status" && event.body.status === "failed" ? "is-error" : event.body.type === "task.completed" && event.body.inspection?.truncated ? "is-limited" : "is-online")} />
                  <span>{eventLabel(event)}</span>
                  <small>{number(event.seq)}</small>
                </li>
              ))}
          </ol>
        </section>
        {task && read && (
          <RecoveryPanel
            task={task}
            refreshKey={changesRevision + attempt}
            onResume={(id) => router.push("/agent/" + id)}
          />
        )}
        {task?.allowCommandProposals && (
          <ExecutionReview
            taskId={taskId}
            refreshKey={changesRevision + attempt}
            onArtifacts={() => setChangesRevision((n) => n + 1)}
          />
        )}
        {(task?.allowChangeProposals || task?.allowCommandProposals) && (
          <ChangeReview
            taskId={taskId}
            refreshKey={changesRevision + attempt}
            managed={managed}
          />
        )}
        {read && (
          <section
            className="agent-answer"
            aria-label={t("پاسخ مدل", "Model answer")}
          >
            <header>
              <h2>{t("پاسخ مدل", "Model answer")}</h2>
              <code dir="ltr">{task.modelId}</code>
            </header>
            <p className="agent-task-prompt" dir="auto">
              {task.prompt}
            </p>
            <div className="agent-answer-text" dir="auto">
              {answer || t("در انتظار پاسخ مدل…", "Waiting for the model…")}
            </div>
            <p className="field-hint">
              {t(
                task.allowChangeProposals
                  ? "پاسخ مدل ممکن است اشتباه باشد. پیشنهادها خودکار اعمال نمی‌شوند؛ هر تغییر را جدا بازبینی و تأیید کن."
                  : "پاسخ مدل ممکن است اشتباه باشد. ابزارها تنها اجازهٔ خواندن، فهرست‌کردن و جستجو دارند.",
                task.allowChangeProposals
                  ? "Model answers may be incorrect. Proposals never apply themselves; review and approve each exact change separately."
                  : "Model answers can be incorrect. Tools only read, list and search permitted files.",
              )}
            </p>
          </section>
        )}
        <p className="field-hint">
          {t(
            "بارگذاری دوباره فقط رویدادها را دریافت می‌کند و بررسی تازه‌ای آغاز نمی‌کند.",
            "Reloading retrieves events without starting a new inspection.",
          )}
        </p>
      </div>
    </div>
  );
}
