"use client";
import Link from "next/link";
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
export function AgentTaskPage({ taskId }: { taskId: string }) {
  const { t, number } = useI18n(),
    message = useAgentError();
  const [task, setTask] = useState<TaskSnapshot | null>(null),
    [events, setEvents] = useState<AgentEvent[]>([]),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false);
  const lastSeq = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        await agentAdapter.session(controller.signal);
        const snapshot = await agentAdapter.task(taskId, controller.signal);
        setTask(snapshot);
        setError("");
        for await (const event of agentAdapter.events(
          taskId,
          lastSeq.current,
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          lastSeq.current = event.seq;
          setEvents((rows) =>
            [...rows.filter((row) => row.seq !== event.seq), event].slice(-100),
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
  const latest = events.findLast(
    (event) => event.body.type !== "inspection.progress",
  );
  const status =
    latest?.body.type === "task.status"
      ? latest.body.status
      : latest?.body.type === "task.completed"
        ? "completed"
        : task?.status;
  const running = status === "running" || status === "queued";
  const labels = {
    queued: t("در صف", "Queued"),
    running: t("در حال بررسی", "Inspecting"),
    completed: t("بررسی کامل شد", "Inspection complete"),
    cancelled: t("متوقف شد", "Cancelled"),
    interrupted: t("بررسی قطع شده است", "Interrupted"),
    failed: t("بررسی ناموفق بود", "Inspection failed"),
  };
  return (
    <div className="collection-page agent-page">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <h1>{t("بررسی ساختار پروژه", "Inspect project structure")}</h1>
            <p>
              {t(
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
          <div className="agent-task-actions">
            <button
              className="secondary-button"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCw size={16} />
              {t("دریافت دوبارهٔ وضعیت", "Refresh status")}
            </button>
            {running && task && (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const request = new AbortController();
                  try {
                    await agentAdapter.command(
                      {
                        protocol: PROTOCOL,
                        commandId: crypto.randomUUID(),
                        workspaceId: task.workspaceId,
                        body: { type: "task.cancel", taskId },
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
                {t("توقف بررسی", "Cancel inspection")}
              </button>
            )}
          </div>
        </section>
        <section
          className="agent-timeline"
          aria-label={t("رویدادهای بررسی", "Inspection activity")}
        >
          <h2>{t("روند بررسی", "Inspection activity")}</h2>
          <ol>
            {events.map((event) => (
              <li key={event.seq}>
                <span className="agent-dot is-online" />
                <span>
                  {event.body.type === "task.status"
                    ? labels[event.body.status]
                    : event.body.type === "task.completed"
                      ? t(
                          "پایان بررسی؛ تعداد موارد: ",
                          "Inspection finished; entries: ",
                        ) + number(event.body.entryCount)
                      : t("موارد بررسی‌شده: ", "Entries inspected: ") +
                        number(event.body.entryCount)}
                </span>
                <small>{number(event.seq)}</small>
              </li>
            ))}
          </ol>
        </section>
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
