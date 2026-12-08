# ADR-006 — durable approval authority and isolated effects

**Status:** Proposed; awaiting approval.

## Decision

One serial engine produces immutable change/command proposals. Runtime issues one-use, expiring approvals bound to actor scope, workspace, task attempt/revision, policy and subject digest. Both clients can review, but only a current authorized controller can resolve. Rejection yields a denied tool result; it cannot be silently reinterpreted as approval.

Apply approved file bytes using preimage revalidation, a write-ahead journal, per-file atomic replacement and receipts. Unknown/partial effects become interrupted and require reconciliation. All generated/project commands—including tests/builds—require review and run in a tested container over a filtered task copy, with no network/live root/secret mounts. Resulting changes need a separate live-file proposal. No unrestricted host fallback.

## Alternatives

Ask approval then run host shell: does not isolate malicious project scripts. Mount live root in sandbox: command can bypass diff approval. Automatically allow “safe-looking” test commands: project scripts can do arbitrary work. Broad persistent approval: stale or altered bytes can gain authority. Git worktree-per-agent: unnecessary and excluded from Phase 1.

## Consequences and validation

Container setup and safe OS file primitives are release prerequisites for respective effects. Read/proposal functionality can ship first, but does not satisfy full Phase 1. Checkpoint resume is explicit and never replays unknown commands. Test approval races/expiry, changed bytes, sandbox absence, network denial, process-tree cancellation, crash windows and partial apply. Budgets and UI evidence are defined in [security design](../security-design.md).
