"use client";
import { useEffect, useState } from "react";
import { FileCheck2, FileDiff } from "lucide-react";
import type { ChangeProposal, TaskSnapshot } from "@omnidesk/agent-protocol";
import { agentAdapter } from "@/lib/adapters/agent";
import { useI18n } from "@/lib/i18n";
import { useAgentError } from "./use-agent-error";
import { ChangeReview } from "./change-review";

export function ProjectChanges({ tasks, refreshKey, managed, onChange }: { tasks: TaskSnapshot[]; refreshKey: number; managed: boolean; onChange: () => void }) {
  const { t } = useI18n(), message = useAgentError();
  const [proposals, setProposals] = useState<ChangeProposal[]>([]);
  const [reviewId, setReviewId] = useState("");
  const [error, setError] = useState("");
  const taskIds = tasks.filter((task) => task.allowChangeProposals || task.allowCommandProposals).map((task) => task.taskId).join(",");
  useEffect(() => {
    const c = new AbortController();
    void Promise.all(taskIds ? taskIds.split(",").map((id) => agentAdapter.changes(id, c.signal)) : []).then((views) => {
      if (!c.signal.aborted) { setProposals(views.flatMap((view) => view.proposals).reverse()); setError(""); }
    }).catch((e) => { if (!c.signal.aborted) setError(message(e)); });
    return () => c.abort();
  }, [taskIds, refreshKey, message]);
  const selected = proposals.some((proposal) => proposal.taskId === reviewId) ? reviewId : proposals[0]?.taskId;
  const statuses: Record<string, string> = { pending: t("پیشنهادی", "Proposed"), applied: t("اعمال شد", "Applied"), rejected: t("رد شد", "Rejected"), applying: t("در حال اعمال", "Applying"), conflict: t("تداخل", "Conflict"), interrupted: t("نیازمند بررسی", "Needs inspection"), expired: t("منقضی", "Expired") };
  return (
    <div className="project-changes">
      <p className="project-inspector-intro">{t("فایل‌های پیشنهادی و اعمال‌شده در این گفت‌وگو. برای دیدن تفاوت‌ها، فایل را انتخاب کن.", "Proposed and applied files in this conversation. Select a file to review its changes.")}</p>
      {error && <p role="alert" className="storage-notice">{error}</p>}
      {!proposals.length ? <div className="project-files-empty"><FileDiff size={28} /><p>{t("هنوز تغییری پیشنهاد نشده است.", "No file changes proposed yet.")}</p></div> : (
        <ul className="project-changed-files">{proposals.map((proposal) => <li key={proposal.id}><button onClick={() => setReviewId(proposal.taskId)} aria-pressed={selected === proposal.taskId}>
          {proposal.status === "applied" ? <FileCheck2 size={16} /> : <FileDiff size={16} />}<code dir="ltr">{proposal.path}</code><span>{statuses[proposal.status]}</span>
        </button></li>)}</ul>
      )}
      {selected && <ChangeReview key={selected} taskId={selected} refreshKey={refreshKey} managed={managed} onChange={onChange} />}
    </div>
  );
}
