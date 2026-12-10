# F. Proposed architecture decision records

The full ADRs remain **Proposed**. M1 implements bounded portions of ADR-001/002/004/005; this does not mean all details or later capabilities in them are accepted or implemented. See the [M1 report](../m1-report.md) for the actual subset and differences.

1. [ADR-001 — standalone runtime](001-local-runtime.md)
2. [ADR-002 — local BFF communication](002-local-communication.md)
3. [ADR-003 — IDE client adapter](003-ide-extension.md) — M3 source subset; editor acceptance pending
4. [ADR-004 — structured agent protocol](004-agent-protocol.md)
5. [ADR-005 — workspace security](005-workspace-security.md)
6. [ADR-006 — execution and approvals](006-execution-approvals.md)
7. [ADR-007 — locally confirmed direct-model selection](007-explicit-direct-model.md) — implemented M2 exception; original full ADRs remain broader proposals.

Resolved scope input: browser app and runtime run on the same computer. Outstanding platform/model/sandbox release evidence is listed in [risks](../risk-assessment.md). Changes to topology or execution authority require revisiting the relevant ADR before implementation.

## M0 approval record — 2026-12-08

The user approved only the local foundation investigation: co-located user-machine deployment, selected workspace, secure local channel, no free command execution and future IDE reuse. This permits the M0 fixture/report work; it does not mark every ADR accepted or authorize their runtime implementation. See [M0 report](../m0-report.md).

## Subsequent M1 record

The later “next stage” instruction authorizes the paired read-only runtime/web milestone. Native workspace reads, private SQLite and versioned inspection events now exist. The portable model engine, extension, approvals, executor, leases and resumable model tasks remain unimplemented. M1's private channel key is an owner-only file with request HMAC/peer proofs, not an OS keychain or TLS transport.

## Subsequent M3 source record

The next-stage instruction authorized the thin IDE adapter. Its source, shared native transport, saved context references and CAS controller transfer now exist. Actual VSIX/editor compatibility is unverified; source writes, executor, timed leases and checkpoint resume remain future work. See [M3 report](../m3-report.md).

## Subsequent M4 bounded record

The user authorized the next milestone and explicitly permitted end-of-phase synthetic write tests/build. Reviewed single-file proposal/application, durable outcomes and cooperative editor guards implement bounded portions of ADR-005/006. Multi-file transactions, isolation against hostile concurrent writers, executor and checkpoint resume remain absent. See [M4 report](../m4-report.md).

## Subsequent M5 bounded record

The next-stage instruction authorizes a fixed-profile isolated executor. The user also explicitly allowed final Agent build, temporary synthetic tests and a real no-network local-image fixture, without image provisioning or real workspace execution. See [M5 report](../m5-report.md). M6 recovery/leases and broader M7 acceptance remain open.

## Subsequent M6 bounded record

The next-stage instruction authorized complete-read checkpoints, explicit fresh-attempt continuation with durable lineage budgets, expiring controller authority, and native unknown-effect inspection records. The user explicitly allowed final synthetic recovery/lease tests and Agent build. Effectful/inspect/failed/completed task continuation and broader M7 release evidence remain absent. See [M6 report](../m6-report.md).
