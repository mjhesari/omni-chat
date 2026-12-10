# Phase 1 requirements baseline

**M6 update:** bounded pure-read continuation, shared attempt budgets, controller leases and native unknown-effect reconciliation now have source implementation. See [M6 report](m6-report.md) for supported/unsupported modes and actual evidence; older absence statements remain historical.

**M5 update:** opted-in command proposals and explicitly confirmed isolated Node/npm profiles now have a bounded implementation; Docker/image provisioning is manual and default-off. See [M5 report](m5-report.md) for actual evidence/limits; older absence statements below are historical.

**M4 update:** opted-in model proposals and reviewed single-file effects now have source implementation. See [M4 report](m4-report.md) for actual scope, explicit default-disabled apply, cooperative editor guards, filesystem limits and final fixture evidence; broader baseline absence statements are historical.

**M3 source update:** shared native transport, IDE adapter, saved context references and CAS task control now exist; editor/VSIX behavior is unverified. The [M3 report](m3-report.md) supersedes earlier absence statements below.

**Status: original planning baseline, supplemented by the narrowed M0 approval below.** This records the supplied “OmniDesk Phase 1 — Web App + Local Agent + IDE Extension Architecture” request and the subsequent topology answer: **Web App and Local Agent on one computer**.

## Product scope

- Preserve general AI chat and the existing Next.js App Router/BFF, TypeScript, OmniRoute, target selection, conversation history and management features.
- Add web workspace creation/selection, explicit pairing, coding tasks, structured progress, results/errors, diffs, approvals, cancellation and supported checkpoint resume.
- Add a VS Code extension with the same task/model functionality; test Cursor compatibility through stable VS Code APIs where feasible.
- Both interfaces use one Local Agent Runtime/Engine; neither UI implements a second tool loop.
- Runtime owns project identification, bounded tree/file/code search, context selection, Git context, model requests, tool calls/results, task limits/cancellation, proposed changes, approved create/modify/delete and controlled terminal/test/build execution.
- Local project operations stay behind workspace authorization. The web app has no arbitrary filesystem API.

## Explicit exclusions

JetBrains implementation, Tauri desktop packaging, multi-agent orchestration, autonomous concurrent agents, cloud project execution, full Git worktree orchestration, enterprise multi-tenant infrastructure and unnecessary rewrites are outside Phase 1. Local multi-root IDE windows select one root per task; SSH/WSL/container-hosted editor workspaces need a later explicit execution-location design.

Hosted public web-to-device access is not required by the user's topology answer. The communication ADR still evaluates direct browser and outbound relay alternatives.

## Architecture requirements

- Engine independent of Next, browser, VS Code and Cursor APIs.
- Shared versioned protocol covers task/workspace identity, state, messages, model activity, tools/results, proposals, decisions, completion/failure and streaming progress.
- OmniRoute remains the model gateway. Discover actual model/combo IDs; do not hardcode a model inventory or assume uniform tool/stream/context support.
- Secure session pairing, expiry/rotation/revocation, path traversal prevention, workspace root checks, sensitive-file rules, execution limits and user-visible audit events are mandatory.
- Treat repository text, README files, comments and tool output as untrusted context. Model commands never grant themselves permission.
- Changes and dangerous commands require explicit human approval; cancellation and reconnection must not replay side effects.
- Provide a source-backed audit/reuse map, Mermaid architecture/flows, proposed directory structure, milestone roadmap, risk assessment and six proposed ADRs.

## Execution restrictions for this task

> Do not modify existing source code.
> Do not install new dependencies.
> Do not run migrations.
> Do not create new modules or packages.
> Do not implement the proposed architecture yet.
> Wait for my approval before beginning implementation.

These instructions allow the requested planning/ADR documents only. Proposed paths and interface snippets in Markdown are design artifacts, not created modules. Future implementation must be separately approved.

## Subsequent M0 approval — 2026-12-08

The user approved local investigation and architectural foundation preparation only: Agent on the user's computer; Web App/Agent co-located; selected-workspace limits; secure local communication; no free commands; extension-compatible engine boundaries for later. Full runtime/IDE/effect implementation is not approved.

The approved deliverable is the [M0 report](m0-report.md), observed platform matrix and a standalone temporary-fixture check. It does not supersede the no-install/no-migration/no-new-runtime-package boundaries. Earlier model/container/production-write spikes are deferred rather than labeled complete.

## Subsequent next-stage instruction — M1

After M0, the user requested the next stage. The [M1 report](m1-report.md) records the resulting read-only runtime, secure local pairing and web integration. This supersedes the original preparation-only restriction for that milestone. M2 model execution, IDE integration, file effects and project commands remain future scope. Existing selected directories require terminal registration; creating new roots is deferred.

## Subsequent next-stage instruction — M2

The user again requested continuation, explicitly approved a small live synthetic tool check and selected `groq/openai/gpt-oss-20b`. The bounded read-only model loop/shared-profile work is recorded in the [M2 report](m2-report.md). No real user workspace registration or egress was performed automatically. The live public catalog omission led to the narrow [locally confirmed direct-model decision](adrs/007-explicit-direct-model.md), without changing gateway visibility. IDE implementation, project file effects and command execution remain future scope.
