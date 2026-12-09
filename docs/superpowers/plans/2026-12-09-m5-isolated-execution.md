# M5 Isolated Execution Implementation Plan

**Goal:** Reviewable model command proposals, individually confirmed noninteractive test/build execution in a local container and shared bounded output/results.

**Architecture:** A completed opted-in model task may contain immutable command proposals. Runtime snapshots only policy-permitted UTF-8 source and binds hashes/image/argv/limits to approval. A native Docker adapter accepts only an explicitly selected local Unix socket, trusted CLI and full local image ID. A fixed in-container Node bootstrap receives bounded JSON through stdin, creates a tmpfs workspace, runs one fixed command profile and emits framed output/results. No host directory or socket is mounted. File outputs become fresh M4 proposals, never direct live-root writes.

**Spec:** Phase 1 M5, ADR-006; existing M4 single-file review boundary. Direct implementation in this session, preserve prior changes.

## Constraints / review focus

- Default disabled; no host-shell fallback, auto-pull, dependency install, image build or global Docker changes. Runtime CLI chooses socket/image; browser/model cannot supply Docker flags, env, mounts or executable paths.
- Fixed profiles: Node's test runner and `npm run test`/`npm run build` without extra user arguments. npm scripts are untrusted and run only inside isolation. No dependencies are copied/installed automatically.
- Docker: full local image SHA-256, Linux, no declared volumes, network none, nonroot, read-only rootfs, no capabilities, no-new-privileges, pids/memory/CPU/tmpfs/time/output bounds, fixed bootstrap entrypoint, no host mounts.
- Snapshot: existing anchored reader and deny/ignore rules, exact bytes without secret redaction, bounded file count/total bytes, canonical snapshot digest. Abort on drift. No full fs copy, links, binary files, credentials, `.git`, `.env`, node_modules, Agent state.
- Decisions require current actor/control/profile, digest, fresh snapshot, expiry and local terminal confirmation. Journal before execution; cancel/timeout/revoke remove the owned container. Unknown/crash outcome is interrupted, never replayed.
- Collect only bounded regular UTF-8 files in the task tmpfs; strict paths and protocol validation. Changed files become new immutable M4 proposals with preimage checks and separate approval. No auto-apply or automatic model continuation.
- Do not claim container or editor compatibility from fake-driver tests. Observe real Docker/image prerequisites before claiming support.
- AGENTS final-only checks remain in force. The user explicitly approved the M5-specific exception for final Agent build/synthetic/container fixtures, without image provisioning or real-workspace execution. M4's exception was not reused.

## Tasks / ownership

- [x] Protocol `execution.ts`, schema v5 and events: bounded CommandSpec/decision/output/result projections; explicit task opt-in and proposal-only tool.
- [x] `execution/{snapshot,bootstrap,container,service}.ts`: filtered source, fixed driver/limits, durable authority/journal/cancel/recovery; integrate with runtime/shared effect lock and M4 output proposals.
- [x] Web BFF/adapter and task review cards with exact command/image/snapshot/limits, approve/reject/cancel and safe output. IDE action-only native picker/confirmation/output using same API.
- [x] Author security/lifecycle/snapshot/real-container fixtures and docs, with explicit unsupported dependency/OS/editor cases.
- [x] End-of-phase static checks; only if the user approves, Agent build and relevant synthetic tests plus one real local-image no-network fixture. No mid-phase test/build loops. Retry only a failed command once after fixes.

## Final evidence

Static checks and Agent build exited 0. Focused synthetic/regression suite passed 31 cases; two Docker opt-in cases ran separately against an existing pinned local image and both passed. This includes actual temporary Node test/npm build, boundary assertions, owned-container cancellation and output bounds. No image provisioning, live model, real workspace, application build or IDE/browser test occurred. See M5 report for exact scope.
