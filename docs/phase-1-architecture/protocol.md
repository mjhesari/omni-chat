# Shared Agent Protocol v1 — proposed contract

**Design only.** Existing `/api/chat` remains text/done/error SSE and continues rejecting tools. Create a dedicated `@omnidesk/agent-protocol` package with runtime JSON decoding; TypeScript casts are insufficient. The protocol contains no Next, DOM, Node or editor imports. HTTP is an adapter; engine state transitions do not depend on request lifetime.

## Identity and envelope

```ts
type Id = string; // UUID for runtime/workspace/task/command/step/proposal records
type Revision = number;
type TaskStatus = "queued" | "running" | "waiting_approval" | "cancelling"
  | "cancelled" | "interrupted" | "completed" | "failed";
type ModelRef = { profileId: Id; profileRevision: Revision; invocationId: string };
type AgentCommand = {
  protocol: "omnidesk.agent/1";
  commandId: Id;
  workspaceId: Id;
  expectedTaskRevision?: Revision;
  body: CommandBody;
};
type CommandBody =
  | { type: "task.start"; conversationId: Id; prompt: string; model: ModelRef;
      contextRefs: ContextRef[] }
  | { type: "task.cancel"; taskId: Id }
  | { type: "task.resume"; taskId: Id; checkpointId: Id }
  | { type: "task.acquire-control"; taskId: Id; expectedLeaseRevision: Revision }
  | { type: "task.renew-control"; taskId: Id; leaseId: Id }
  | { type: "approval.resolve"; taskId: Id; approvalId: Id;
      subjectDigest: string; decision: "approve" | "reject" };
type ContextRef = { relativePath: string; contentHash?: string;
  range?: { startLine: number; endLine: number } };
```

Authentication supplies the actor and authorized workspace; a body is not an identity assertion. No raw root, arbitrary URL, model credential or executable JavaScript appears in task commands. Runtime independently resolves every context reference under the registered root. Runtime creates conversation IDs on an authorized conversation-creation request; clients cannot use an unknown ID to attach another client's context.

Command acceptance and effect receipts are distinct:

```ts
type CommandReceipt = { commandId: Id; accepted: true; taskId: Id;
  taskRevision: Revision };
type ApplyReceipt = { receiptId: Id; proposalId: Id;
  outcome: "applied" | "conflict" | "interrupted";
  verifiedPostimages: { path: string; hash: string | null }[] };
type ExecutionReceipt = { executionId: Id;
  outcome: "completed" | "cancelled" | "outcome_unknown";
  exitCode?: number; outputArtifactId?: Id; outputTruncated: boolean };
```

Commands return `CommandReceipt` or a typed error. `task.cancel` is idempotent for already-terminal tasks. State-changing commands require the expected revision except cancel (always allowed to authorized controllers/owners) and start. Runtime stores commandId + actor + workspace + body digest and response atomically: identical retries return the existing result; reusing an ID with a different body is a conflict. This is not a promise of exactly-once execution of external commands.

## Durable task and event projection

```ts
type TaskSnapshot = {
  taskId: Id; workspaceId: Id; conversationId: Id; model: ModelRef;
  revision: Revision; attempt: number; status: TaskStatus;
  latestSeq: number; checkpointId?: Id;
  resume: { supported: boolean; reason?: string };
  lease?: { clientId: Id; leaseId: Id; revision: Revision; expiresAt: string };
};
type AgentEvent = {
  protocol: "omnidesk.agent/1";
  eventId: Id; taskId: Id; workspaceId: Id;
  seq: number; taskRevision: Revision; attempt: number; at: string;
  body: EventBody;
};
type EventBody =
  | { type: "task.status"; status: TaskStatus; reason?: string }
  | { type: "message.delta"; messageId: Id; text: string }
  | { type: "model.started"; requestId: Id; model: ModelRef }
  | { type: "model.finished"; requestId: Id; outcome: "ok" | "error" | "cancelled" }
  | { type: "tool.call"; stepId: Id; callId: string; tool: ToolName;
      safeArguments: unknown }
  | { type: "tool.result"; stepId: Id; callId: string; result: ToolResult }
  | { type: "change.proposed"; proposalId: Id; digest: string; summary: string }
  | { type: "approval.required"; approval: Approval }
  | { type: "approval.resolved"; approvalId: Id; decision: "approve" | "reject" }
  | { type: "command.output"; stepId: Id; stream: "stdout" | "stderr";
      text: string; truncated: boolean }
  | { type: "change.applied"; proposalId: Id; receiptId: Id }
  | { type: "task.completed"; summary: string }
  | { type: "task.failed"; error: AgentError };
type ToolName = "workspace.tree" | "file.read" | "file.search" | "code.search"
  | "git.status" | "git.diff" | "change.propose" | "command.propose";
type ToolResult = { outcome: "ok" | "denied" | "error" | "cancelled";
  summary: string; artifactId?: Id; truncated?: boolean };
type AgentError = { code: "invalid_request" | "unauthorized" | "forbidden"
  | "conflict" | "busy" | "limit_exceeded" | "capability_unknown"
  | "model_unsupported" | "sandbox_unavailable" | "outcome_unknown"
  | "expired" | "internal"; message: string; retryable: boolean };
```

Event tool arguments/results are safe projections; full private bytes live in authorized bounded artifacts. Proposed files, command approval subjects and snapshot reads are separate authenticated resources, not pasted into every event. Model requests are engine-internal through `ModelPort`, with start/finish activity events; there is no client endpoint for injecting arbitrary model/tool results.

State transition plus corresponding event persists in one SQLite transaction. Sequence is monotonic per task; receivers deduplicate by taskId/seq. SSE uses `id: <seq>`, `event: agent`, `data: <AgentEvent>`. Nonpersistent heartbeat comments carry no seq. `afterSeq` resumes replay, never re-executes tools. Compact only behind a durable snapshot; if the cursor predates retained events, return `cursor_expired` transport error with snapshot instructions, not fabricated missing events. Unknown major protocol versions are rejected; unknown event types are a visible incompatibility, not silently treated as text.

Suggested bounds: 256 KiB command JSON, 12,000-character user prompt, 20 context refs, 64 KiB event, 16 KiB delta/output chunk, 1 MiB arguments per fully assembled tool call rejected before parsing if exceeded. Large diffs/results use ≤2 MiB artifact pages. Exact limits are schema constants with tests. Output truncation is explicit.

## Proposals and approval subjects

```ts
type FileOperation =
  | { kind: "create"; path: string; preimage: null; postimageHash: string;
      contentArtifactId: Id }
  | { kind: "modify"; path: string; preimage: string; postimageHash: string;
      contentArtifactId: Id }
  | { kind: "delete"; path: string; preimage: string; postimageHash: null };
type ChangeProposal = { proposalId: Id; taskId: Id; workspaceId: Id;
  revision: Revision; operations: FileOperation[]; digest: string };
type CommandSpec = { executable: string; argv: string[]; cwd: string;
  envNames: string[]; timeoutMs: number; sandboxImageDigest: string;
  network: "none"; snapshotDigest: string };
type Approval = { approvalId: Id; taskId: Id; workspaceId: Id;
  attempt: number; taskRevision: Revision; expiresAt: string;
  subject: { kind: "changes"; proposalId: Id }
    | { kind: "command"; executionId: Id };
  subjectDigest: string };
```

A proposed command has a runtime-created `executionId`, distinct from the command envelope's deduplication `commandId`. The authoritative pending action is persisted server-side. Client resolves an approval by ID/digest, not by resubmitting arbitrary changed file bytes or argv. Digest covers workspace/attempt, proposal revision, every normalized path/preimage/postimage and command environment values/policy version as applicable. UI can show permitted environment names/redacted values; hidden secret values are not allowed command inputs. Approval is one-use, expires and requires a fresh authorized gesture from a client with approval scope and a valid control lease. The model is never an approver.

While waiting, no step advances the task revision merely because an observer connects or renews a separate lease. Rejection becomes a `denied` tool result; the engine may explain or make a distinct proposal but cannot repeatedly resubmit the same rejected digest. Applying changed bytes or changing command parameters always requires a new approval.

## Cancellation, resume and arbitration

- One active runtime task and one controller lease. Observers in the other UI may request control; takeover uses lease compare-and-set, explicitly invalidates unresolved approvals and issues new ones for unchanged subjects after review. Two simultaneous approvals: one decision succeeds, the other conflicts.
- Cancellation first persists `cancelling`, closes approval authority, aborts model calls, kills the owned container/process group, then records `cancelled` only after reconciliation. An uncertain file/command outcome becomes `interrupted/outcome_unknown`.
- UI disconnect closes its event reader only. Lease expiry stops new work, aborts active execution and produces an interrupted checkpoint after reconciliation. No autonomous indefinite task continues without a live controller.
- Resume is supported only from cancelled/interrupted tasks with a known checkpoint and no unknown side effect. Recheck root identity, grants, profile/model revision and workspace hashes; increment attempt, invalidate old approvals, reconstruct supported model/tool transcript and reacquire control. A partially streamed model turn is discarded and may be explicitly regenerated, not resumed at a provider byte offset.
- Never replay an uncertain command or partial file apply. Recovery checks receipts/postimages; human resolution is required for ambiguous outcomes. Resume failure is an explicit conflict or unsupported state.

These rules are shared by both adapters. No transport disconnect, automatic HTTP retry or plugin reload may be interpreted as approval.
