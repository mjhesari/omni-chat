# OmniDesk Phase 1 — proposed architecture

**Current status through M7:** bounded local-preview evidence is recorded in the [M7 report](m7-report.md); full Phase 1 acceptance remains open. The [current Persian implementation guide](../current-implementation.fa.md) consolidates implemented behavior, setup, storage, APIs and limitations. Earlier milestone descriptions below preserve their historical scope; statements about untested packaging/Cursor or future containers are superseded by M5/M7 evidence.

See historical [M0](m0-report.md)/[M1](m1-report.md) evidence, the [observed platform matrix](platform-matrix.md), current [M2 report](m2-report.md) and [Local Agent runbook](../local-agent.md). M2 adds the bounded read-only model loop and explicit shared profile. M4 adds reviewed single-file changes, defaulting to apply-disabled; M5 adds reviewed isolated Node/npm execution, disabled without native Docker/image configuration. See the [M5 report](m5-report.md). See the [M4 report](m4-report.md) for authority, limits and execution evidence. See the [M3 report](m3-report.md) for the new thin IDE source adapter and its unexecuted acceptance gates.

The user confirmed that the Web App and Local Agent run on the **same computer**. This package therefore recommends a local, single-OS-user design. “Session” means an explicitly paired local browser/IDE session, not an existing OmniDesk cloud account. Hosted HTTPS access, remote IDE workspaces and account-based relay are separate scope decisions, not hidden prerequisites.

## Executive recommendation

Keep the root Next.js app and its Route Handlers. Add one standalone TypeScript Local Agent process with a framework-independent engine. Both clients use that process: browser → existing same-origin Next BFF → authenticated loopback runtime; IDE webview → extension host → authenticated loopback runtime. The runtime owns workspace boundaries, task state, model/tool loops, proposals, approvals and isolated execution. General chat and existing management remain supported.

Use versioned JSON commands plus replayable SSE events for agent tasks, separate from the existing text-only chat protocol. Reuse framing, safe transport patterns, model IDs, catalog/settings UX and test infrastructure. Do not duplicate an engine, model catalog or provider credential manager inside the extension.

Start with a paired read-only task from the web, connect the IDE to the same persisted task, then add approved patch application, and finally controlled commands/tests. A first read-only milestone is an MVP slice, **not completion of Phase 1**.

## Documents

| Deliverable | Document |
| --- | --- |
| M7 current release audit and scope gaps | [M7 report](m7-report.md), [matrix](m7-release-matrix.md), [artifacts](m7-artifacts.md) |
| M6 bounded read continuation, control leases and limits | [M6 report](m6-report.md) |
| M5 isolated execution, prerequisites and limits | [M5 report](m5-report.md) |
| M4 reviewed single-file proposals/effects and limits | [M4 report](m4-report.md) |
| M3 source adapter and pending editor validation | [M3 report](m3-report.md) |
| Implemented M2 model loop, shared profile and validation | [M2 report](m2-report.md) |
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
| Original proposed ADRs and implemented M2 exception | [ADR index](adrs/README.md) |
| Source verification and external constraints | [Evidence](evidence.md) |

## Approval boundary

The user approved local M0 preparation and successive M1–M6 work, explicitly approved a small synthetic live-model check and selected `groq/openai/gpt-oss-20b`. M2 implements the paired read-only model workflow. Workspace registration, profile adoption and exceptional direct-model allowance still require local gestures. No real user workspace was registered, gateway visibility changed or real profile adopted automatically during development.

Container-backed execution remains a future proposal, not an approved or tested M0 capability. No unrestricted host-shell fallback is enabled.

The historical M0 matrix records host/CLI observations. M1/M2 add macOS descriptor-relative read and Chromium desktop/mobile evidence; M2 also verifies a real Groq model tool round trip and serial loop using synthetic data. Editor compatibility, Linux/Windows validation, broader multi-file effects and command sandbox operation remain later gates. M4 fixture coverage does not prove safe operation against hostile concurrent same-user writers. Cursor compatibility remains untested.

## Planning integrity

The original architecture/protocol documents are broader proposals. Current M1–M4 reports and runbook supersede baseline absence statements. Six local npm packages now exist; runtime SQLite is v6. M3 adds development-only VS Code types and esbuild; its builds/IDE tests have not run. [ADR-007](adrs/007-explicit-direct-model.md) records the verified direct-model exception to public discovery. No credentials, environment contents or private gateway URLs are included.
