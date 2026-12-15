"use client";
import { useEffect, useState } from "react";
import {
  PROTOCOL,
  changeDiff,
  type ChangeProposal,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
export function ChangeReview({
  taskId,
  refreshKey,
  managed = false,
  onChange,
}: {
  taskId: string;
  refreshKey: number;
  managed?: boolean;
  onChange?: () => void;
}) {
  const { t } = useI18n(),
    message = useAgentError();
  const [proposals, setProposals] = useState<ChangeProposal[]>([]),
    [task, setTask] = useState<TaskSnapshot | null>(null),
    [enabled, setEnabled] = useState(false),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    void Promise.all([
      agentAdapter.changes(taskId, c.signal),
      agentAdapter.task(taskId, c.signal),
    ])
      .then(([view, task]) => {
        if (c.signal.aborted) return;
        setProposals(view.proposals);
        setEnabled(view.applyEnabled);
        setTask(task);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(message(e));
      });
    return () => c.abort(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, refreshKey, attempt]);
  const statuses: Record<string, string> = {
    pending: t("در انتظار بازبینی", "Awaiting review"),
    rejected: t("رد شده", "Rejected"),
    applied: t("اعمال شده", "Applied"),
    applying: t("در حال اعمال", "Applying"),
    conflict: t("نسخه تغییر کرده", "Conflict"),
    interrupted: t("نتیجه نیازمند بررسی است", "Outcome needs inspection"),
    expired: t("مهلت پایان یافته", "Expired"),
  };
  async function decide(p: ChangeProposal, approve: boolean) {
    if (!task || busy) return;
    const label =
      p.operation === "delete"
        ? t("حذف این فایل را تأیید می‌کنی؟", "Confirm deleting this file?")
        : t(
            "دقیقاً این تغییر روی فایل اعمال شود؟",
            "Apply exactly this change?",
          );
    if (
      !window.confirm(
        (approve ? label : t("این پیشنهاد رد شود؟", "Reject this proposal?")) +
          "\n" +
          p.path +
          "\n" +
          p.digest,
      )
    )
      return;
    setBusy(p.id);
    setError("");
    try {
      await agentAdapter.decideChange(
        {
          proposalId: p.id,
          digest: p.digest,
          expectedControlRevision: task.controlRevision ?? 0,
          decision: approve ? "approve" : "reject",
          confirmDelete: approve && p.operation === "delete",
        },
        AbortSignal.timeout(120000),
      );
      setAttempt((n) => n + 1);
      onChange?.();
    } catch (e) {
      setError(message(e));
      setAttempt((n) => n + 1);
      onChange?.();
    } finally {
      setBusy("");
    }
  }
  return (
    <section
      className="agent-change-review"
      aria-label={t("بازبینی تغییر فایل", "Review file changes")}
    >
      <div className="agent-task-actions">
        <h2>{t("پیشنهادهای تغییر فایل", "Proposed file changes")}</h2>
        <button
          className="secondary-button"
          disabled={!!busy}
          onClick={() => setAttempt((n) => n + 1)}
        >
          {t("تازه‌سازی", "Refresh")}
        </button>
      </div>
      {task?.canControl === false && <button className="secondary-button" disabled={!!busy} onClick={async () => {
        setBusy("control");
        try {
          await agentAdapter.command({ protocol: PROTOCOL, commandId: crypto.randomUUID(), workspaceId: task.workspaceId,
            body: { type: "task.acquire-control", taskId, expectedControlRevision: task.controlRevision ?? 0 },
          }, AbortSignal.timeout(15000));
          setAttempt((n) => n + 1);
        } catch (e) { setError(message(e)); } finally { setBusy(""); }
      }}>{t("گرفتن کنترل برای بازبینی", "Take control to review")}</button>}
      <p className="field-hint">
        {t(
          managed ? "نسخهٔ قبل و بعد را بررسی کن. با تأیید، همین تغییر روی فایل پروژه اعمال می‌شود." : "هر پیشنهاد یک فایل است. نسخهٔ قبل و بعد را بررسی کن؛ تأیید نهایی در ترمینال Local Agent هم لازم است.",
          managed ? "Review both versions. Approval applies this exact change to the project file." : "Each proposal changes one file. Review both exact versions; final approval in the Local Agent terminal is also required.",
        )}
      </p>
      {!enabled && (
        <p className="field-hint">
          {t(
            "اعمال غیرفعال است؛ Runtime باید با گزینهٔ --file-changes reviewed اجرا شود.",
            "Apply is disabled. Start the Runtime with --file-changes reviewed to enable individually reviewed changes.",
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="storage-notice">
          {error}
        </p>
      )}
      {!proposals.length && (
        <p>{t("پیشنهادی ثبت نشده است.", "No proposals saved.")}</p>
      )}
      {proposals.map((p) => (
        <article className="agent-change-card" key={p.id}>
          <header>
            <h3>
              <code dir="ltr">{p.path}</code>
            </h3>
            <span>
              {p.operation === "create"
                ? t("ایجاد", "Create")
                : p.operation === "delete"
                  ? t("حذف", "Delete")
                  : t("ویرایش", "Modify")}{" "}
              · {statuses[p.status]}
            </span>
          </header>
          <details>
            <summary>
              {t("بررسی نسخهٔ دقیق قبل و بعد", "Review exact before and after")}
            </summary>
            <pre
              className="agent-change-diff"
              dir="ltr"
              tabIndex={0}
              aria-label={t("تفاوت خطوط فایل", "File line diff")}
            >
              {changeDiff(p.before, p.after)}
            </pre>
            <div className="agent-change-images" dir="ltr">
              <div>
                <h4>{t("قبل", "Before")}</h4>
                <pre tabIndex={0}>
                  {p.before === null
                    ? t("فایل وجود ندارد", "File absent")
                    : p.before}
                </pre>
              </div>
              <div>
                <h4>{t("بعد", "After")}</h4>
                <pre tabIndex={0}>
                  {p.after === null
                    ? t("فایل حذف می‌شود", "File will be deleted")
                    : p.after}
                </pre>
              </div>
            </div>
            <p className="field-hint">
              <code dir="ltr">{p.digest}</code>
            </p>
          </details>
          {p.status === "pending" && (
            <>
              <p className="field-hint">
                {task?.status !== "completed"
                  ? t(
                      "برای اعمال، منتظر پایان اجرای مدل بمان.",
                      "Wait for the model task to finish before applying.",
                    )
                  : !task?.canControl
                    ? t(
                        "برای تصمیم‌گیری باید کنترل‌کنندهٔ فعلی باشی.",
                        "Only the current controller can decide.",
                      )
                    : t(
                        "پیش از تأیید، فایل را در همهٔ ویرایشگرها ذخیره یا ببند.",
                        "Save or close the affected file in every editor before approval.",
                      )}
              </p>
              <div className="agent-task-actions">
                <button
                  className="primary-button"
                  disabled={
                    !!busy ||
                    !enabled ||
                    !task?.canControl ||
                    task.status !== "completed"
                  }
                  onClick={() => void decide(p, true)}
                >
                  {busy === p.id
                    ? t(
                        managed ? "در حال اعمال…" : "منتظر تأیید ترمینال…",
                        managed ? "Applying…" : "Waiting for terminal approval…",
                      )
                    : p.operation === "delete"
                      ? t("تأیید حذف فایل", "Approve file deletion")
                      : t("تأیید و اعمال", "Approve and apply")}
                </button>
                <button
                  className="secondary-button"
                  disabled={!!busy || !task?.canControl}
                  onClick={() => void decide(p, false)}
                >
                  {t("رد پیشنهاد", "Reject proposal")}
                </button>
              </div>
            </>
          )}
          {p.status === "interrupted" && (
            <p role="alert">
              {t(
                "عملیات را تکرار نکن. فایل روی دیسک را بررسی کن؛ بازگردانی هم به پیشنهاد و تأیید تازه نیاز دارد.",
                "Do not replay this operation. Inspect the file on disk; rollback requires a new reviewed proposal.",
              )}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
