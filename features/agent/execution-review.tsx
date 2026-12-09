"use client";
import { useEffect, useState } from "react";
import {
  COMMANDS,
  EXECUTION_LIMITS,
  type CommandSpec,
  type ExecutionDecision,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
export function ExecutionReview({
  taskId,
  refreshKey,
  onArtifacts,
}: {
  taskId: string;
  refreshKey: number;
  onArtifacts: () => void;
}) {
  const { t } = useI18n(),
    message = useAgentError();
  const [rows, setRows] = useState<CommandSpec[]>([]),
    [task, setTask] = useState<TaskSnapshot | null>(null),
    [available, setAvailable] = useState(false),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const [values, task, capability] = await Promise.all([
          agentAdapter.executions(taskId, c.signal),
          agentAdapter.task(taskId, c.signal),
          agentAdapter.executor(c.signal),
        ]);
        if (c.signal.aborted) return;
        setRows(values);
        setTask(task);
        setAvailable(capability.available);
        if (values.some((r) => r.status === "running"))
          timer = setTimeout(() => void load(), 1500);
      } catch (e) {
        if (!c.signal.aborted) setError(message(e));
      }
    };
    void load();
    return () => {
      c.abort();
      clearTimeout(timer);
    }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, refreshKey, attempt]);
  async function decide(
    row: CommandSpec,
    decision: ExecutionDecision["decision"],
  ) {
    if (!task || busy) return;
    if (
      !window.confirm(
        t(
          "این تصمیم برای اجرای ایزوله ثبت شود؟",
          "Confirm this isolated execution decision?",
        ) +
          "\n" +
          COMMANDS[row.profile].join(" ") +
          "\n" +
          row.digest,
      )
    )
      return;
    setBusy(row.id);
    setError("");
    try {
      await agentAdapter.decideExecution(
        {
          executionId: row.id,
          digest: row.digest,
          expectedControlRevision: task.controlRevision ?? 0,
          decision,
        },
        AbortSignal.timeout(120000),
      );
      setAttempt((n) => n + 1);
      onArtifacts();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  }
  const labels: Record<string, string> = {
    pending: t("در انتظار تأیید", "Awaiting approval"),
    running: t("در حال اجرا", "Running"),
    completed: t("پایان موفق دستور", "Command exited successfully"),
    failed: t("خروج ناموفق", "Nonzero exit"),
    cancelled: t("متوقف شد", "Cancelled"),
    rejected: t("رد شد", "Rejected"),
    interrupted: t("نیازمند بررسی نتیجه", "Outcome requires inspection"),
    expired: t("منقضی", "Expired"),
  };
  return (
    <section
      className="agent-change-review"
      aria-label={t("اجرای ایزوله", "Isolated execution")}
    >
      <div className="agent-task-actions">
        <h2>{t("تست و build در محیط ایزوله", "Isolated tests and builds")}</h2>
        <button
          className="secondary-button"
          disabled={!!busy}
          onClick={() => {
            setAttempt((n) => n + 1);
            onArtifacts();
          }}
        >
          {t("تازه‌سازی", "Refresh")}
        </button>
      </div>
      <p className="field-hint">
        {t(
          "اجرا روی کپی پالایش‌شده، بدون شبکه و بدون اتصال پوشهٔ اصلی انجام می‌شود. وابستگی‌ها خودکار نصب نمی‌شوند.",
          "Runs a filtered copy with no network or live-root mounts. Dependencies are not installed automatically.",
        )}
      </p>
      {!available && (
        <p role="status">
          {t(
            "Executor آماده نیست؛ Docker و image محلی باید در اجرای Agent مشخص شوند.",
            "Executor unavailable. Configure a compatible local Docker image/socket when starting the Agent.",
          )}
        </p>
      )}
      {error && (
        <p className="storage-notice" role="alert">
          {error}
        </p>
      )}
      {!rows.length && (
        <p>{t("دستوری پیشنهاد نشده است.", "No commands proposed.")}</p>
      )}
      {rows.map((row) => (
        <article className="agent-change-card" key={row.id}>
          <h3>
            <code dir="ltr">{COMMANDS[row.profile].join(" ")}</code>
          </h3>
          <p>
            {labels[row.status]}
            {row.exitCode !== null ? " · exit " + row.exitCode : ""}
          </p>
          <details>
            <summary>
              {t("جزئیات دقیق اجرا", "Exact execution details")}
            </summary>
            <p dir="ltr">
              <code>{row.image}</code>
            </p>
            <p dir="ltr">
              Snapshot: <code>{row.snapshotDigest}</code>
            </p>
            <p>
              {t(
                "فایل‌ها / موارد حذف‌شده از کپی: ",
                "Files / omitted from copy: ",
              )}
              {row.fileCount} / {row.omittedCount}
            </p>
            <p>
              {EXECUTION_LIMITS.seconds}s · {EXECUTION_LIMITS.memoryMiB} MiB ·{" "}
              {EXECUTION_LIMITS.pids} PIDs · 1 CPU
            </p>
            <code dir="ltr">{row.digest}</code>
          </details>
          <div className="agent-task-actions">
            {row.status === "pending" && (
              <>
                <button
                  className="primary-button"
                  disabled={
                    !!busy ||
                    !available ||
                    !task?.canControl ||
                    task.status !== "completed"
                  }
                  onClick={() => void decide(row, "approve")}
                >
                  {busy === row.id
                    ? t("منتظر ترمینال…", "Waiting for terminal…")
                    : t("تأیید اجرا", "Approve execution")}
                </button>
                <button
                  className="secondary-button"
                  disabled={!!busy || !task?.canControl}
                  onClick={() => void decide(row, "reject")}
                >
                  {t("رد", "Reject")}
                </button>
              </>
            )}
            {row.status === "running" && (
              <button
                className="secondary-button"
                disabled={!!busy || !task?.canControl}
                onClick={() => void decide(row, "cancel")}
              >
                {t("توقف کانتینر", "Cancel container")}
              </button>
            )}
          </div>
          <pre
            className="agent-change-diff"
            dir="auto"
            tabIndex={0}
            aria-label={t(
              "خروجی دستور؛ دادهٔ غیرقابل اعتماد",
              "Command output; untrusted data",
            )}
          >
            {row.output || t("خروجی ثبت نشده است.", "No output recorded.")}
          </pre>
          {row.truncated && (
            <p>
              {t(
                "حد خروجی/منابع رسید یا خروجی ناقص است.",
                "Output/resource bound reached or output is incomplete.",
              )}
            </p>
          )}
          {!!row.artifactProposalIds.length && (
            <p>
              {t(
                "پیشنهاد تغییر فایل از نتیجه ثبت شد؛ بخش تغییرات را تازه‌سازی و جدا تأیید کن.",
                "Output file changes were saved as proposals. Refresh the changes section and review them separately.",
              )}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
