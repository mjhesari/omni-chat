# OmniDesk Phase 1 Implementation Plan

> Execution follows the active user/repository instructions. Template skill references do not authorize delegation or installing missing skills. Checkboxes record verified milestone work.

**Approval gate:** The user's successive M0–M2 instructions authorize the delivered preparation, paired read-only runtime and model loop. See [M0](../../phase-1-architecture/m0-report.md), [M1](../../phase-1-architecture/m1-report.md), [M2 evidence](../../phase-1-architecture/m2-report.md) and the [detailed M2 plan](2026-12-09-m2-read-only-model-agent.md). M3 source is delivered with IDE/VSIX acceptance pending; M4 implements a bounded reviewed single-file slice; M5 adds bounded isolated Node/npm execution; M6 adds bounded read recovery; M7 release evidence remains pending. Free commands remain disabled.

**Goal:** Deliver web and VS Code/Cursor clients for one local workspace-bounded agent runtime, while preserving general chat and OmniRoute management.

**Architecture:** Keep the root Next app and Route Handler BFF. A standalone TypeScript runtime owns a portable serial engine, SQLite task/event state, workspace tools, approval authority and container-backed command executor. Browser uses same-origin BFF delegation; extension host uses native loopback grants to that same runtime.

**Tech Stack:** Existing Next.js/React/TypeScript/OmniRoute. M1 adds two local npm workspaces, Node 26.5.1 runtime, strict protocol decoders, built-in SQLite and a fixed descriptor-relative C reader/lock helper. No third-party runtime dependency was added. VS Code APIs, model engine and container executor remain future work.

**Spec:** [Requirements](../../phase-1-architecture/requirements.md), [target architecture](../../phase-1-architecture/proposed-architecture.md), [protocol](../../phase-1-architecture/protocol.md), [security](../../phase-1-architecture/security-design.md).

## Global Constraints

- “Do not introduce a `src/` directory if the existing project does not use one.”
- “Do not introduce NestJS, Express, or a separate backend framework without a strong technical justification.” No such justification is established; none is proposed.
- “The extension must not contain a separate implementation of the Agent Engine.”
- “OmniRoute must remain the model gateway.” No hardcoded second model inventory.
- “Do not treat repository content, README files, code comments, or tool output as trusted instructions.”
- “The Agent must not automatically execute arbitrary destructive commands.”
- Web App and runtime run on the same computer (user-confirmed). One OS user, one runtime, one active task; two client adapters.
- Preserve existing general chat, model/combo selection, management, browser history and root layout. Agent history/protocol is separate.
- No JetBrains, Tauri, cloud execution, concurrent agents, full worktree orchestration or enterprise tenant platform in Phase 1.
- Historical planning/M0 restrictions applied before implementation approval. The subsequent next-stage instruction permits bounded M1 source/package/runtime-state changes. Later milestones require their own scope instruction.

## Review Focus

1. Wrong origin/client/workspace IDs must never authorize file/task access; M1 cross-client authorization tests.
2. A parent path changed to a symlink/junction between review and apply must not escape the root; M0 fixture evidence and a required production path proof before M4 apply tests.
3. Fragmented/invalid model tool arguments or incomplete SSE must never execute; M2 parser/transcript tests.
4. Two approvals, dirty buffers or changed preimages must not apply stale bytes; M4 race/review tests.
5. Crash/lease loss during command or partial apply must not replay side effects on resume; M5 cancellation and M6 recovery tests.

## Proposed repository interfaces

Most interfaces below remain future design. M1's actual subset and names live in `packages/agent-protocol/index.ts`, `packages/local-agent/` and `lib/server/agent/`; the [runbook](../../local-agent.md) maps these. The draft protocol is broader than the implemented inspection-only wire types. [Repository design](../../phase-1-architecture/repository-design.md) and [model integration](../../phase-1-architecture/model-integration.md) retain the future dependency direction/model interfaces.

- `packages/agent-protocol/index.ts`: exports `AgentCommand`, `AgentEvent`, `TaskSnapshot`, `ChangeProposal`, `CommandSpec`, `Approval`, `ModelRef`, `AgentError`, `decodeCommand(unknown): AgentCommand` and `decodeEvent(unknown): AgentEvent`.
- `packages/omniroute-client/index.ts`: portable target/framing/error exports; `streamAgentTurn(request: ModelTurnRequest, signal: AbortSignal): AsyncIterable<ModelDelta>`. Tool transcript/request/delta types live in `tools.ts`; no UI/runtime imports.
- `packages/agent-engine/ports.ts`: `ModelPort.streamTurn`, `ToolPort.invoke`, `TaskStore` (transactional state/event/checkpoint methods), `ApprovalPort.request`, `ExecutionPolicy`. Engine export: `runTask(taskId: string, ports: EnginePorts, signal: AbortSignal): Promise<void>`.
- `packages/local-agent/runtime.ts`: `acceptCommand(actor: AuthenticatedActor, command: AgentCommand): Promise<CommandReceipt>` and `subscribe(actor, taskId, afterSeq, signal): AsyncIterable<AgentEvent>`. IDs in the body do not authenticate actor.
- `packages/local-agent/changes/apply.ts`: `applyApprovedProposal(actor, approvalId, subjectDigest): Promise<ApplyReceipt>`. It resolves persisted bytes, not client-supplied arbitrary content.
- `packages/local-agent/execution/container.ts`: `executeApprovedCommand(actor, approvalId, signal): Promise<ExecutionReceipt>`. Executor results and command-acceptance `CommandReceipt` are distinct types.
- `packages/local-agent/auth/grants.ts`: `AuthenticatedActor` is derived from verified grants and contains `principalId`, `clientId`, granted workspace IDs/scopes and expiry; never decoded from an untrusted actor body. `AgentSession` in the BFF contains session/client/runtime/grant identity and expiry, not browser-visible bearer credentials.
- Next `lib/server/agent/session.ts`: `requireAgentSession(request): Promise<AgentSession>`; runtime transport authenticates/delegates per session/workspace. Extension `runtime-client.ts` uses the same decoded wire protocol.

## M0 — local foundation investigation (approved scope complete)

**Goal:** Check local architectural feasibility without implementing an Agent Runtime or enabling effects. **Authority:** user approved M0 only, with Web App/runtime co-located and free commands disabled. This narrower scope supersedes the original G1–G5 implementation spike.

**Files:** added `scripts/check-agent-foundation.mjs`; recorded `docs/phase-1-architecture/m0-report.md` and `platform-matrix.md`; updated architecture approval/status records. Existing application source/configuration and dependencies remain unchanged.

**Interfaces:** no runtime API/engine export is created. The probe prints a safe structured report and exits; temporary filesystem/SQLite/auth/listener fixtures are not product modules.

- [x] Inspect current local OS/Node and available tool CLI versions without reading credentials.
- [x] Exercise selected-root static path/exclusion, symlink/hardlink and no-follow fixture behavior; explicitly record concurrent parent-race safety as unverified.
- [x] Exercise temporary SQLite rollback/commit/constraints/reopen and synthetic expiring, workspace/client-bound one-use challenge semantics.
- [x] Exercise an ephemeral loopback-only native-auth HTTP fixture, wrong Host/Origin, missing/wrong credentials and lack of command/filesystem routes.
- [x] Record 28 passing checks, observed platform limits, unchanged application boundary and deferred prerequisites.

**Acceptance:** M0 investigation/preparation is complete, not a production security or running-agent claim. Repeat with `node scripts/check-agent-foundation.mjs`; local listener permission may be required by the test harness.

**Deferred:** production pairing/session integration to M1; tool-capable model probe/driver support decisions to M1/M2 as needed; anchored parent-safe production file writes to M4; container/commands to M5; IDE compatibility to a later approved extension milestone. No live model request, dependency installation, application migration or command executor is performed by M0.

## M1 — paired runtime, durable protocol and web read boundary (implemented)

**Goal:** Start one process, register a root locally and let one paired web session invoke only bounded reads/observe a synthetic task. **Dependencies:** scoped M0 evidence; resolve production identity/path/storage choices during M1 before exposing project reads; no command sandbox required for plain file reads.

**Files:** `packages/agent-protocol/index.ts`; `packages/local-agent/{cli,server,runtime}.ts`, `auth/grants.ts`, `workspace/files.ts`, `storage/{sqlite,lock}.ts`, `native/reader.c`; Next `lib/server/agent/{handler,session,discovery,runtime-client}.ts`, `app/api/agent/v1/[...segments]/route.ts`, `app/(workspace)/projects/page.tsx`, `app/(workspace)/agent/[taskId]/page.tsx`, `features/agent/`, `lib/adapters/agent.ts`. Root package/tsconfig/lockfile changes isolate the builds. Tests are `tests/agent/*.test.mjs` and `tests/agent-ui/agent.spec.ts`.

**Interfaces:** produces strict v1 inspection start/cancel commands/events, `InspectionRuntime.accept`, durable task snapshots/events and `requireAgentSession`. There is no model engine/ModelPort yet; inspection deterministically counts permitted entries.

- [x] Add protocol, Host/Origin, pairing denial/reuse/expiry, wrong workspace, missing-grant, channel proof/replay, refresh-family, root/path and deduplication tests; exercise the new suite before implementation.
- [x] Implement private discovery/kernel singleton lock, terminal-confirmed challenge redemption, hash-only grants/rotation and bounded in-memory BFF sessions. Add stricter Agent routes without replacing legacy routes.
- [x] Implement runtime-only SQLite schema v1, transactional event/command deduplication, one existing-root registration and bounded descriptor-relative read/search. No model-controlled config/plugin loading.
- [x] Add Persian/English project/pairing UI and same-origin fetch SSE; verify cookie/CSRF, session reset, crash/restart, replay and desktop/mobile accessibility.
- [x] Finish final regression verification and record results in the M1 report: 9 Agent tests, 6 Agent browser tests, 99 legacy browser passes/1 existing conditional skip, four existing check scripts, lint, typecheck and production build.

**Acceptance:** unpaired requests get no project data; one registered root cannot access a sibling; reattaching replays the same inspection without effects. Only existing roots are supported, with terminal `REGISTER`; root creation is deferred. **Security:** no browser runtime bearer or arbitrary runtime URL/path proxy. Read-only native-helper safety was tested on macOS; Linux remains untested. No full Phase 1 release claim.

## M2 — first end-to-end model-driven read-only coding task (implemented bounded slice)

**Goal:** Web task → real OmniRoute tool loop → bounded project read/search → streamed answer; no writes/commands. This completes the first usable MVP slice with M1. **Dependencies:** M1 and one separately verified tool-compatible model; M0 did not enable one.

**Files:** future `packages/omniroute-client/{index,framing,errors,targets,tools,capabilities}.ts`, `node/profile.ts`; `packages/agent-engine/{index,ports,loop,context,state-machine}.ts`; runtime gateway composition; `features/agent/{agent-workspace,task-provider,tool-activity}.tsx`, `app/(workspace)/agent/[taskId]/page.tsx`. Modify existing `lib/integration/chat-protocol.ts` only for proven shared framing extraction, `lib/server/omniroute.ts`/configuration wrappers for opt-in profile adoption. Tests: `tests/agent/tool-stream.test.ts`, `engine.test.ts`, `gateway-profile.test.ts`.

**Interfaces:** implements `streamAgentTurn`, `ModelPort`, `runTask` and current protocol projections. Runtime is the sole adopted profile writer; Next and runtime read the same profile/revision; engine receives inference-only access.

- [x] Add and exercise fragmented/multibyte/multiple-call/duplicate-ID/missing-DONE/invalid-JSON/unknown-tool/result-order, context/call/round budget and cancellation tests.
- [x] Extract portable framing/targets/transport while preserving legacy errors and text-only `openAIText`; register only read/list/search schemas.
- [x] Implement serial bounded engine and runtime workspace provenance/redaction. Verify synthetic gateway/filesystem composition and the selected real model with synthetic ToolPort data; no real user files read/sent. Unproven combos stay disabled.
- [x] Add locally approved staged shared-profile adoption, runtime-only canonical writes, private Next pointer, conflict/revision handling and capability invalidation. Legacy unused behavior remains compatible.
- [x] Add Persian/English model selection, explicit cost/context consent, answer/tool/failure/cancel/reload views; native tests run without any Next process. Record live discovery exception in ADR-007.

**Acceptance/tests:** the real selected model completed the strict probe and actual serial engine with one in-memory synthetic read; paired native/browser suites separately exercise actual temporary file reads with a fake gateway. No real user workspace egress was tested. Exact invocation IDs, unregistered-effect rejection, malformed-round denial and old chat/settings compatibility are verified. **Security:** no automatic probes, project writes or commands. [ADR-007](../../phase-1-architecture/adrs/007-explicit-direct-model.md) permits a management-confirmed, locally approved direct model absent from public discovery; no gateway setting is changed.

## M3 — IDE adapter attaches to the same engine

**Current:** source delivered; see [M3 report](../../phase-1-architecture/m3-report.md) and [detailed M3 plan](2026-12-09-m3-ide-adapter.md). The unchecked execution gates below remain pending under the user’s new verification restriction.

**Goal:** VS Code project-aware panel, with Cursor compatibility check, controls/observes the same persisted task as web. **Dependencies:** M2.

**Files:** future `packages/ide-extension/{package.json,tsconfig.json,extension.ts,runtime-client.ts,workspace-context.ts,diff-provider.ts,webview/index.tsx}`, `test/`; root test/build scripts; no engine imported in extension. Tests: `tests/agent/cross-client.test.ts` plus extension-host tests.

**Interfaces:** consumes existing command/event/model/workspace projections; host messages decode against a small allowlist, and never expose credentials or arbitrary command execution.

- [ ] Write failing host/webview message, untrusted/remote root, multi-root selection, credential leak and two-client lease tests.
- [ ] Implement user-triggered connect/pair/register, selection/context attachment, SecretStorage custody, model picker, transcript/task activity and cancel/control takeover.
- [ ] Bundle a minimal CSP-restricted webview; reuse presentation where practical without importing Next hooks/context. Keep runtime operational when the extension/web closes.
- [ ] Observe a web-started task in IDE, take explicit control and cancel; observe an IDE-started task from web. Run VSIX smoke tests on recorded VS Code and Cursor versions.

**Acceptance:** same task IDs/event sequence in both UIs, no second model catalog/engine, IDE works with Next stopped, unknown remote locations blocked. **Security:** automatic activation never executes repository content or starts privileged task actions.

## M4 — reviewed create/modify/delete and diffs

**Current bounded slice:** [M4 report](../../phase-1-architecture/m4-report.md), [detailed plan](2026-12-09-m4-reviewed-file-changes.md). Single-file proposals, default-disabled individually confirmed effects and journal outcomes are implemented. No atomic multi-file batch, automatic rollback or hostile-concurrent-writer isolation is claimed; editor acceptance remains pending. The user explicitly authorized focused temporary-fixture build/tests at the end of this phase.

**Goal:** Both clients review and resolve exact file proposals through runtime authority. **Dependencies:** M3 and a new proof of safe production write path primitives; M0 fixture checks are insufficient.

**Files:** future runtime `changes/{proposals,apply}.ts`, `security/{policy,approvals}.ts`; engine effect-proposal integration; web `features/agent/{diff-review,approval-card}.tsx`; extension diff provider/dirty-buffer adapter; tests `tests/agent/approval.test.ts`, `apply.test.ts`, `dirty-buffer.test.ts`.

**Interfaces:** implements `ChangeProposal`, `Approval`, `applyApprovedProposal` and receipts. No tool directly writes arbitrary bytes from a UI body.

- [ ] Write failing tests for traversal/parent swap/hardlinks, dirty editor/preimage drift, expired/replayed/cross-workspace digest, two simultaneous approvals, explicit delete and crash mid-batch.
- [ ] Implement immutable artifacts/diff subjects, single-use transactional decisions and runtime revalidation, journal/per-file atomic apply and postimage receipts. Reject unsupported encodings/oversize proposals visibly.
- [ ] Add web diff/reject/approve and IDE virtual-document diff/native gesture; block dirty affected buffers and refresh conflict proposals instead of overwriting.
- [ ] Verify rejected/stale proposals do not change disk; applied exact bytes match receipts; partial apply becomes interrupted with reconciled recovery.

**Acceptance:** create/modify/delete all reviewable in both UIs; delete has explicit confirmation; concurrent decisions cannot double-apply. **Security:** rejected digest is not auto-resubmitted; policy change invalidates old approvals; rollback is a fresh reviewed change.

## M5 — isolated commands, tests and builds

**Current bounded slice:** [M5 report](../../phase-1-architecture/m5-report.md), [detailed plan](2026-12-09-m5-isolated-execution.md). Fixed Node/npm profiles, filtered snapshots, explicit local image/socket, no-network/no-mount container policy, separate approval and output artifacts; arbitrary commands/dependency provisioning/general builds/editor acceptance remain outside verified scope.

**Goal:** Controlled noninteractive terminal output and exit results, including repository tests/builds. **Dependencies:** M4 plus newly validated container environment/images; M0 recorded CLI presence only. Interactive PTY is not required for this slice.

**Files:** future `packages/local-agent/execution/container.ts`, engine command proposals, runtime command receipts/output projection; web/extension terminal-activity cards; tests `tests/agent/executor.test.ts`, `executor-security.test.ts`.

**Interfaces:** `executeApprovedCommand(...): Promise<ExecutionReceipt>` consumes persisted `CommandSpec`/approval, never client Docker arguments; emits bounded command output and final outcome.

- [ ] Write failing tests for missing sandbox, rejected/changed command digest, secret-env/mount requests, network attempt, script writes outside task copy, fork/resource exhaustion and cancellation of descendants.
- [ ] Implement filtered snapshots, fixed executable/image policy, non-root/no-network/no-secret-mount container execution and CPU/memory/PID/time/output bounds. Provision dependencies/images only through separately approved operator flow.
- [ ] Stream sanitized stdout/stderr and exit status to both clients; retain task-copy mutations only as new proposals. Add explicit test/build command approval UX and denied prerequisite states.
- [ ] Validate process/container termination, bounded output and no live-root changes without M4 approval. A missing executor is a typed failure, never a host-shell fallback.

**Acceptance:** one real test/build workflow completes safely; cancellation stops owned execution; no secret/network/live-root access. **Security:** allowlisted command names alone do not confer safety; project scripts remain untrusted.

## M6 — checkpoint resume, crash reconciliation and budgets

**Current bounded slice:** [M6 report](../../phase-1-architecture/m6-report.md), [detailed plan](2026-12-09-m6-safe-recovery.md). Complete read checkpoints, fresh child attempts/shared budgets, controller leases and native reconciliation are implemented. Effectful task resume, wire/provider continuation and broad failure-injection/editor release acceptance remain unsupported/unverified.

**Goal:** Supported cancel/reconnect/resume semantics with no side-effect replay. **Dependencies:** M5.

**Files:** future runtime storage/recovery/checkpoints and engine state-machine/context; protocol snapshot/lease logic; web/IDE resume/recovery views; tests `tests/agent/recovery.test.ts`, `replay.test.ts`, `lease.test.ts`.

**Interfaces:** finishes `TaskSnapshot.resume`, `task.resume`, `task.acquire-control`, event snapshot/cursor-expiry behavior and interrupted-state reconciliation.

- [ ] Write failure-injection tests before/after model/tool/approval/apply/command journal boundaries, lease expiry during command, refresh rotation races and stale event cursors.
- [ ] Implement safe checkpoint persistence, interrupted recovery, idempotent command receipts and explicit resume with new attempt/approval invalidation. Never rerun an unknown command or claim provider byte-offset continuation.
- [ ] Implement bounded context reduction with provenance, explicit truncation and changed-profile/workspace checks before resume. Require local reconciliation for unknown effects.
- [ ] Test UI reconnect/replay without execution, cross-client controller takeover, BFF restart requiring re-pair and explicit supported versus unsupported resume states.

**Acceptance:** cancelled/interrupted tasks resume only from reconciled checkpoints; conflicting approvals/transcripts fail visibly; limits stop runaway loops. **Security:** reconnect is never approval; control lease/event authorization stays enforced.

## M7 — Phase 1 release verification

**Goal:** Prove both interfaces satisfy the requested Phase 1 scope on an explicit compatibility matrix. **Dependencies:** M0–M6.

**Files:** future cross-client/OS adversarial fixtures, documentation/setup/runbook and approved packaging scripts for CLI/VSIX only. No Tauri/JetBrains/relay/multi-agent expansion.

- [ ] Run read/search → propose → reject/approve → apply → isolated test/build → visible result → cancel/reconnect → safe resume in web and IDE, on the same runtime workspace.
- [ ] Run protocol, policy, model, storage, path, extension trust, dirty-buffer, crash and resource-limit tests with no unreviewed failures. Record untested/unsupported platforms explicitly.
- [ ] Run existing `check:adapters`, `check:gateway`, `check:management`, `check:settings`, TypeScript, ESLint, build and four existing Playwright suites sequentially; verify general chat/management/history behavior.
- [ ] Review secret/redaction/retention, local listener exposure, dependency/license distribution and operator install/stop/revoke/recovery instructions. Approve release only with evidence for the chosen targets.

**Acceptance:** all user inclusion items map to passing tests or an explicitly approved limitation; Cursor cannot be labeled supported solely from VS Code tests. **Security:** no capability enabled solely because a UI checkbox exists.

## Proposed verification commands

M1 adds `build:protocol`, `build:agent`, `agent`, `test:agent` and `test:agent:ui`; see the [runbook](../../local-agent.md). The M0 fixture command remains available. Extension-host/model/container verification commands remain future work, not runnable release evidence.

## Self-review and approval handoff

Requirements map: web/IDE shared engine M1–M3; workspace/context/Git M0–M2/M5; diffs and approved file effects M4; terminal/test/build M5; cancellation/reconnect/supported resume M1–M6; OmniRoute capability/selection M2; authentication/permissions/limits M0–M7. Scope exclusions remain unchanged. Review Focus cases each have named tests above. Dependencies follow the interface ownership declared here; no client bypasses runtime authority.

M0–M2 are delivered as bounded milestones. M3 source is implemented but editor/VSIX acceptance remains unchecked; M4 implements a bounded single-file slice; M5 adds bounded isolated profiles; M6 adds bounded read recovery; M7 release acceptance remains pending. Next priorities are M3 editor acceptance → approved file changes (M4) → isolated commands (M5) → checkpoint recovery (M6) → release evidence (M7). No real workspace/profile was adopted or capability grant seeded automatically during development.
