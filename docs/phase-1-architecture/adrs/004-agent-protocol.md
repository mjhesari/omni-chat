# ADR-004 — dedicated versioned command/event protocol

**Status:** Proposed; awaiting approval.

## Context

Existing `/api/chat` carries text/done/error and intentionally rejects tool deltas. Forcing tool activity and approvals into text would make replay/authorization ambiguous.

## Decision

Keep general chat intact. Add `omnidesk.agent/1` runtime-validated command/event schemas, workspace/task identities, model refs, ordered task events, artifact-backed proposals and exact approval subjects. JSON POST controls actions; SSE carries persisted events with sequence cursors. Engine-local `ModelPort` handles model rounds; clients observe safe activity rather than supplying arbitrary model/tool responses.

Use command IDs/body digests for deduplication and task/lease revisions for conflicts. Replay never executes tools. UI disconnect is not task cancellation; explicit cancel/lease expiry and safe checkpoint resume have separate semantics. [Normative draft](../protocol.md).

## Alternatives

Reuse text chat payload: fewer types but no faithful tool call/result or authority model. WebSocket-only RPC: workable, but adds connection management without solving persistence/replay. Full JSON-RPC/plugin platform: unnecessary generality for fixed Phase 1 actions.

## Consequences and validation

Need schema decoders on both bridges, durable state/event transactions and compatibility handling. Small shared package has no platform imports. Test fragmented streams, version mismatch, cursor expiry, duplicate/conflicting commands, two-client decisions and restart without side-effect replay. Do not claim exactly-once external command execution.

## M6 implemented boundary

Read continuation creates a new task under a shared durable budget and consumes a supported complete read checkpoint exactly once. It does not restore a provider wire transcript or effect-capable task. Persisted controller leases require explicit takeover after expiry; unknown effects remain interrupted and need native inspection acknowledgment. No retention/cursor pruning was added; existing valid history remains available. See [M6 report](../m6-report.md).
