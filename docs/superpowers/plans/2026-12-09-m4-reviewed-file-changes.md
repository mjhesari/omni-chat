# M4 Reviewed File Changes Implementation Plan

**Goal:** Model-created immutable single-file proposals, shared Web/IDE review, and explicit guarded create/modify/delete through the Runtime.

**Architecture:** Read tasks optionally enable a proposal-only tool; the model cannot apply. Proposals persist exact UTF-8 pre/postimages, hashes and a policy-bound digest. A separate current-controller decision, local terminal confirmation, editor guard check and anchored native helper apply one file at a time. No command execution or automatic continuation after effects.

**Spec:** Phase 1 M4 and ADR-005/006. Implementation is performed directly in this session, preserving prior uncommitted work.

## Constraints

- Existing read tasks remain read-only by default. Explicit proposal mode does not itself authorize writes.
- At most 8 single-file proposals per task, 32 KiB per image, existing parent directories only, UTF-8 without NUL. Reject sensitive/ignored paths and images requiring secret redaction. No implicit directory creation, batch transaction, automatic rollback or executable command.
- One-use immutable digest, 10-minute expiry, workspace/task/profile/policy/control binding; replay cannot apply twice. Duplicate rejected subjects cannot silently reappear in the same task.
- Registered IDE dirty-buffer guards are shared with Web; stale guards fail closed. Local terminal confirmation is required even for Web. Unconnected editors remain outside observable buffer state and must be saved/closed by the operator.
- Descriptor/no-follow native operations, preimage comparison, parent/root identity recheck, same-directory staging/fsync, no-replace create, atomic replacement and per-file journal receipts. Same-user hostile processes and the final POSIX check-to-rename race are outside a guaranteed filesystem isolation boundary; do not claim a general sandbox.
- An applying record found on restart becomes interrupted, never replayed. Recovery is explicit inspection/new reviewed proposal, never automatic rollback.
- The user's explicit exception authorizes full Agent build and focused M4 synthetic temporary-workspace tests **at the end of this phase only**, alongside the final lint/typecheck. No live model or actual user-workspace effects. IDE host/browser smoke remains unverified.

## Files / steps

- [x] Protocol `changes.ts`: strict proposal/decision/view types, tool/start option and events. Store schema v4: proposals, journal and editor guards.
- [x] Runtime `changes/{service,writer,editors}.ts`, `native/writer.c`, workspace bounded exact read/policy check. Include current authorization, profile/control expiry rechecks around terminal confirmation and commit, no UI-supplied file bytes.
- [x] Engine proposal-only schema/port and model tool service; Runtime injects task identity, stores proposals and emits safe IDs. Existing read tool behavior remains unchanged.
- [x] Web API fixed routes/adapters, accessible Persian/English preimage/postimage review and exact-subject approve/reject/delete confirmation.
- [x] IDE native diff provider, native proposal picker/decision, live dirty-buffer heartbeats; no webview credentials or arbitrary command payloads.
- [x] Focused tests: create/modify/delete, stale preimage, symlink/hardlink/traversal/root drift, duplicate/expired/stale controller decisions, dirty/stale guards, crash journal recovery; update docs with limits and actual final evidence.
- [x] End-of-phase verification only: lint/typecheck; Agent build; focused synthetic M4 tests (plus directly touched engine/protocol/client regressions), bounded output and one failed-command retry after fixes.

## Final evidence

Static checks and Agent build exited 0. The focused fixture command covered 27 unique tests: 24 passed in the sandbox, 3 listener-dependent cases failed with EPERM; the single retry of affected files with local-listener access passed. No unresolved failure remains. No real model/workspace, application build, browser or IDE host/VSIX check was used. See M4 report for exact boundaries and remaining editor acceptance.
