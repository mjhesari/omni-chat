# M6 Safe Recovery Implementation Plan

**Goal:** Explicit bounded read-task continuation from complete read-round checkpoints, expiring controller authority and visible unknown-effect recovery without replay.

**Architecture:** Save deterministic redacted read observations only after a completed read-tool round; never persist/replay partial assistant streams or opaque provider transcripts. Resume creates a new read-only child task under the same lineage budget after profile/source checks and explicit context consent. A separate 60-second controller lease renews through current clients; expiry interrupts inference/containers and blocks approvals. Unknown file/container effects require native operator reconciliation and cannot resume automatically.

**Spec:** Phase 1 M6; preserve M1–M5 and the existing trusted-local-user boundaries. Implement directly in this session.

## Constraints / review focus

- Browser/IDE reload, attach, refresh, pairing, token rotation and lease renewal never start inference or approve effects.
- Only interrupted/cancelled pure read tasks with a complete supported checkpoint can resume. Effect-capable tasks, inspect mode, partial first rounds, unknown journal outcomes, changed profile/source or exhausted budgets expose a reason and fail closed. Resume is a fresh model request, not provider byte-offset/transcript continuation.
- Three attempts per lineage; lifetime six model requests, twelve tool calls, 64k output characters. Charge requests/tools before execution even if interrupted. Existing per-attempt timeout/context limits remain.
- Bounded deterministic checkpoint reduction with explicit omission/truncation and path/hash/range provenance. Verify retained file references and original selected context before resume. Omit directory/search bodies rather than silently treating them as current source.
- One-use checkpoint consumption, command ID deduplication and new task ID; preserve prior event history, invalidate pending subjects on successful continuation. Current-controller CAS and native profile/workspace policy remain authority.
- Controller lease 60s; browser/IDE renew every 20s only after explicit start/takeover/attach by the current owner. Renew cannot resurrect an expired lease; explicit takeover is required. Startup expires old leases, never restarts a task or effect.
- Unknown outcomes remain interrupted with a visible reason; native operator can record explicit reconciliation only after inspecting disk/container state. No rollback/replay decision endpoint in model/webview data.
- Event replay uses snapshot baseline plus strictly monotonic task/seq validation; invalid future cursors fail visibly. No event retention/pruning is introduced, so old valid cursors remain supported.
- AGENTS final-only verification applies. The user explicitly approved the M6-specific exception for final Agent build and temporary synthetic recovery/lease tests; prior phase exceptions were not reused.

## Tasks

- [x] Protocol recovery commands/views/events and schema v6 (leases, recovery checkpoints, lineage budgets, reconciliation receipts).
- [x] Portable Engine boundary/charge callbacks; Runtime recovery service (source validation, dedup/consume/new attempt, budgets, native reconciliation) and lease enforcement across model/apply/execution.
- [x] Web/IDE explicit resume/takeover/renew UI, snapshot/cursor handling and native reconciliation instructions; BFF token-refresh race protection.
- [x] Synthetic crash/checkpoint/lease/cursor/concurrency tests and truthful runbook/report.
- [x] One final lint/typecheck; if approved, Agent build + focused recovery/touched regressions only. Retry only failed command once after fixes; no live model, image provisioning or real-workspace effects.

## Final evidence

Static checks and Agent build exited 0. Of 47 unique focused cases, 46 passed on the initial run; one historical cancelled-task takeover expectation was aligned with M6’s explicit recovery authority semantics and its single-file retry passed. No remaining failure. No production app/VSIX/editor/browser check, live model, image/container run or real-workspace effect occurred. See M6 report for exact supported modes, fixture evidence and remaining M7 acceptance.
