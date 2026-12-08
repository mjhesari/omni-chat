# OmniDesk Phase 1 — proposed architecture

**Status: M0 complete; M1 read-only runtime implemented after the user's subsequent “next stage” instruction. M2–M7 remain future, unapproved implementation.**

See the historical [M0 report](m0-report.md), [observed platform matrix](platform-matrix.md), current [M1 report](m1-report.md) and [Local Agent runbook](../local-agent.md). M1 adds real local pairing, bounded project reads and deterministic inspection; it does not add a model loop, file changes, command execution or an IDE extension.

The user confirmed that the Web App and Local Agent run on the **same computer**. This package therefore recommends a local, single-OS-user design. “Session” means an explicitly paired local browser/IDE session, not an existing OmniDesk cloud account. Hosted HTTPS access, remote IDE workspaces and account-based relay are separate scope decisions, not hidden prerequisites.

## Executive recommendation

Keep the root Next.js app and its Route Handlers. Add one standalone TypeScript Local Agent process with a framework-independent engine. Both clients use that process: browser → existing same-origin Next BFF → authenticated loopback runtime; IDE webview → extension host → authenticated loopback runtime. The runtime owns workspace boundaries, task state, model/tool loops, proposals, approvals and isolated execution. General chat and existing management remain supported.

Use versioned JSON commands plus replayable SSE events for agent tasks, separate from the existing text-only chat protocol. Reuse framing, safe transport patterns, model IDs, catalog/settings UX and test infrastructure. Do not duplicate an engine, model catalog or provider credential manager inside the extension.

Start with a paired read-only task from the web, connect the IDE to the same persisted task, then add approved patch application, and finally controlled commands/tests. A first read-only milestone is an MVP slice, **not completion of Phase 1**.

## Documents

| Deliverable | Document |
| --- | --- |
| Implemented M1 subset and validation | [M1 report](m1-report.md) |
| Current runtime setup, limits and API | [Local Agent runbook](../local-agent.md) |
| Requirements and boundaries | [Requirements](requirements.md) |
| A. Verified current architecture and reuse map | [Current audit](current-audit.md) |
| B. Target diagrams, flows and lifecycles | [Proposed architecture](proposed-architecture.md) |
| Web/runtime pairing and transport alternatives | [Communication](communication.md) |
| Shared commands, events and state semantics | [Protocol](protocol.md) |
| OmniRoute reuse and tool capability policy | [Model integration](model-integration.md) |
| C. Package boundaries and proposed tree | [Repository design](repository-design.md) |
| Security, workspace/files/commands and approvals | [Security design](security-design.md) |
| D. Milestones with acceptance and tests | [Implementation plan](../superpowers/plans/2026-12-08-omnidesk-phase-1.md) |
| E. Risks and unresolved release gates | [Risk assessment](risk-assessment.md) |
| F. Six proposed ADRs | [ADR index](adrs/README.md) |
| Source verification and external constraints | [Evidence](evidence.md) |

## Approval boundary

The user first approved local M0 investigation/preparation and subsequently requested the next stage. M1 implements the paired read-only runtime/web boundary. Full model-driven engine, file modifications, terminal and IDE implementation remain future work. Workspace selection and pairing require local terminal gestures; no user's real workspace was registered automatically during implementation.

Container-backed execution remains a future proposal, not an approved or tested M0 capability. No unrestricted host-shell fallback is enabled.

The host/Node and available CLI versions are recorded in the historical M0 matrix. M1 adds macOS descriptor-relative read and Chromium desktop/mobile evidence. Editor compatibility, Linux/Windows validation, safe project writes, command sandbox operation and a tool-capable gateway target remain later gates. Cursor compatibility remains untested.

## Planning integrity

The initial architecture/ADR/protocol documents are design proposals, not statements that all Phase 1 features exist. M0 and the original architecture audit remain historical baselines. The M1 report/runbook describe the actual subset and supersede earlier no-runtime status statements. M1 introduces two local npm packages, runtime-only SQLite schema v1 and bounded Web App additions; no new third-party package dependency is added. No credentials, environment contents or live gateway data are included.
