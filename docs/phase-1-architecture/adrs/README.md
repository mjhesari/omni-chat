# F. Proposed architecture decision records

The full ADRs remain **Proposed**. M1 implements bounded portions of ADR-001/002/004/005; this does not mean all details or later capabilities in them are accepted or implemented. See the [M1 report](../m1-report.md) for the actual subset and differences.

1. [ADR-001 — standalone runtime](001-local-runtime.md)
2. [ADR-002 — local BFF communication](002-local-communication.md)
3. [ADR-003 — IDE client adapter](003-ide-extension.md)
4. [ADR-004 — structured agent protocol](004-agent-protocol.md)
5. [ADR-005 — workspace security](005-workspace-security.md)
6. [ADR-006 — execution and approvals](006-execution-approvals.md)

Resolved scope input: browser app and runtime run on the same computer. Outstanding platform/model/sandbox release evidence is listed in [risks](../risk-assessment.md). Changes to topology or execution authority require revisiting the relevant ADR before implementation.

## M0 approval record — 2026-12-08

The user approved only the local foundation investigation: co-located user-machine deployment, selected workspace, secure local channel, no free command execution and future IDE reuse. This permits the M0 fixture/report work; it does not mark every ADR accepted or authorize their runtime implementation. See [M0 report](../m0-report.md).

## Subsequent M1 record

The later “next stage” instruction authorizes the paired read-only runtime/web milestone. Native workspace reads, private SQLite and versioned inspection events now exist. The portable model engine, extension, approvals, executor, leases and resumable model tasks remain unimplemented. M1's private channel key is an owner-only file with request HMAC/peer proofs, not an OS keychain or TLS transport.
