"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PROTOCOL,
  RECOVERY_LIMITS,
  type RecoveryView,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
export function RecoveryPanel({
  task,
  refreshKey,
  onResume,
}: {
  task: TaskSnapshot;
  refreshKey: number;
  onResume: (taskId: string) => void;
}) {
  const { t } = useI18n(),
    message = useAgentError();
  const [view, setView] = useState<RecoveryView | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    void agentAdapter
      .recovery(task.taskId, c.signal)
      .then((v) => {
        if (!c.signal.aborted) setView(v);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(message(e));
      });
    return () => c.abort();
  }, [task.taskId, refreshKey, message]);
  const reasons: Record<string, string> = {
    ready: t(
      "ادامه از checkpoint خواندنی آماده است.",
      "A read checkpoint is available for continuation.",
    ),
    task_not_stopped: t("کار هنوز متوقف نشده است.", "Task is not stopped."),
    unsupported_mode: t(
      "ادامهٔ این نوع کار پشتیبانی نمی‌شود.",
      "This task mode cannot resume.",
    ),
    effectful_task: t(
      "ادامهٔ کار دارای پیشنهاد فایل/دستور پشتیبانی نمی‌شود؛ عملیات قبلی بازپخش نخواهد شد.",
      "Tasks with file/command capabilities cannot resume. Prior effects will not replay.",
    ),
    no_checkpoint: t(
      "هیچ دور خواندنیِ کامل برای ادامه ثبت نشده است.",
      "No complete read round was checkpointed.",
    ),
    checkpoint_consumed: t(
      "این checkpoint قبلاً برای تلاش دیگری استفاده شده است.",
      "This checkpoint already created another attempt.",
    ),
    budget_exhausted: t(
      "بودجهٔ مشترک تلاش‌ها پایان یافته است.",
      "The shared attempt budget is exhausted.",
    ),
    needs_reconciliation: t(
      "نتیجهٔ عملیات نامعلوم است؛ پس از بررسی فایل/کانتینر، RECONCILE را در ترمینال Agent ثبت کن.",
      "An effect outcome is unknown. Inspect files/containers, then record RECONCILE in the Agent terminal.",
    ),
  };
  async function resume() {
    if (!view?.supported || busy) return;
    if (
      !window.confirm(
        t(
          "ادامه با درخواست تازهٔ مدل و ارسال دوبارهٔ مشاهدات محدود پروژه انجام شود؟ مصرف سهمیه خواهد داشت و عملیات قبلی اجرا نمی‌شود.",
          "Continue with a fresh model request and bounded saved project observations? This consumes quota and never replays prior effects.",
        ),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const receipt = await agentAdapter.command(
        {
          protocol: PROTOCOL,
          commandId: crypto.randomUUID(),
          workspaceId: task.workspaceId,
          body: {
            type: "task.resume",
            taskId: task.taskId,
            checkpointRevision: view.checkpointRevision,
            expectedControlRevision: task.controlRevision ?? 0,
            allowWorkspaceContext: true,
          },
        },
        AbortSignal.timeout(15000),
      );
      onResume(receipt.taskId);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="agent-change-review"
      aria-label={t("بازیابی کار", "Task recovery")}
    >
      <h2>{t("بازیابی و بودجه", "Recovery and budget")}</h2>
      {error && (
        <p className="storage-notice" role="alert">
          {error}
        </p>
      )}
      {view && (
        <>
          <p>{reasons[view.reason]}</p>
          <p className="field-hint">
            {t(
              "تلاش / درخواست مدل / ابزار / خروجی: ",
              "Attempt / model requests / tools / output: ",
            )}
            {view.attempt}/{RECOVERY_LIMITS.attempts} · {view.requestsUsed}/
            {RECOVERY_LIMITS.requests} · {view.toolsUsed}/
            {RECOVERY_LIMITS.tools} · {view.outputUsed}/
            {RECOVERY_LIMITS.outputCharacters}
          </p>
          {(view.truncated || view.omittedObservations > 0) && (
            <p>
              {t(
                "مشاهدات قبلی محدود/خلاصه شده‌اند؛ موارد حذف‌شده: ",
                "Prior observations were bounded/reduced; omitted entries: ",
              )}
              {view.omittedObservations}
            </p>
          )}
          {view.nextTaskId && (
            <p>
              <Link href={"/agent/" + view.nextTaskId}>
                {t("بازکردن تلاش بعدی", "Open the next attempt")}
              </Link>
            </p>
          )}
          {view.supported && (
            <button
              className="primary-button"
              disabled={busy || !task.canControl}
              onClick={() => void resume()}
            >
              {t("ادامهٔ صریح از checkpoint", "Continue from checkpoint")}
            </button>
          )}
        </>
      )}
      <p className="field-hint">
        {t(
          "کنترل ۶۰ ثانیه اعتبار دارد و این صفحه آن را تمدید می‌کند. اتصال دوباره اجازهٔ ادامه نیست؛ برای کنترل منقضی‌شده، گرفتن کنترل را انتخاب کن.",
          "Control lasts 60 seconds and this page renews it. Reconnection never resumes work; explicitly take control again after expiry.",
        )}
      </p>
    </section>
  );
}
