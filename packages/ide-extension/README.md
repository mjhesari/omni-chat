# OmniDesk Local Agent (M3–M6 source preview)

A thin VS Code adapter for the same read-only Local Agent used by OmniDesk Web. No Next server is needed while operating an already configured Agent. Requires one **trusted local file workspace**, the same OS user, and a separately started Agent registered for that exact canonical directory. Remote/WSL/SSH/container, virtual and multi-root windows are rejected.

## Prepare and install

From the repository root (development/operator commands, never Agent tools):

```sh
npm ci
npm run build:agent
npm run package:ide
```

Packaging requires the system `zip` command. Install `packages/ide-extension/dist/omnidesk-local-agent-0.1.0.vsix` through **Extensions → Install from VSIX**. This is a private development package, not a Marketplace release. This phase did **not** execute the bundle/VSIX commands or an IDE host smoke test; installability and Cursor compatibility remain unverified.

The manifest targets stable VS Code `^1.95.0`; the bundle targets the IDE's Node 20+ host, independent of the standalone Agent's required Node 26.5.1–26.x on macOS/Linux. Only macOS Runtime operation has prior M1/M2 execution evidence.

## Connect

1. Build/restart the Agent after this update. Register the open workspace through its CLI (`REGISTER`). The normal local Web origin is still required by CLI configuration even when Next is stopped.
2. Run **OmniDesk: Open Local Agent**, then **Connect**. Use `PAIR` in the Agent terminal for a fresh one-use code, enter it in the native password input and type `APPROVE` in the terminal. Web and IDE have independent grants.
3. Reopening the extension can restore its own grant from VS Code SecretStorage. It never silently starts a task. Nondefault `OMNIDESK_AGENT_HOME` must be inherited by the IDE process as well as the Agent/Web processes; no repository setting supplies a runtime URL or token.
4. **Inspect structure** makes no model request. **Ask your project** lists only independent models verified against the current shared profile. Configure/adopt the profile and explicitly verify a model from Web → Projects first. No probe or provider credential manager is implemented in this extension.
5. Starting a model task requires a native model picker, question input and explicit context/quota confirmation. Up to one selected saved range is attached by this UI (200 lines, bounded text); the protocol supports up to five. Dirty, untitled, out-of-root or excluded selections fail closed. Runtime re-reads/hash-checks saved bytes before model egress. Selection is a reference, never unchecked editor content.
6. **Attach recent task** observes one of the last 50 tasks for this workspace. Both clients use identical task IDs and persisted SSE event sequences. Web → Projects → Shared Web and IDE tasks finds IDE-started tasks; **Copy task ID** also allows `/agent/<taskId>` navigation.
7. Observers must choose **Take control** and confirm before cancelling. CAS control revisions reject stale simultaneous takeovers. Reconnect/attach is never takeover or another inference request.
8. **Disconnect** revokes this IDE grant and forgets its secret. To revoke every client, type `REVOKE` in the Agent terminal. Closing a panel detaches its stream; it does not stop the independent bounded task.

## Boundaries

The webview receives only a safe presentation projection. Its CSP denies network, frames, arbitrary resources and inline scripts; model/file text uses `textContent`. Only action names pass to the native host; messages cannot supply paths, URLs, task IDs, model IDs, secrets, shell commands or file writes. Credentials stay in SecretStorage/host memory. No filesystem-write or terminal capability lives in the extension. M4 adds native virtual-document diffs and explicit decisions sent to the Runtime; checkpoints, timed renewable control leases and automatic resume remain absent.

The private loopback HTTP channel authenticates requests and response peer/status with HMAC, without TLS or OS process isolation. The existing trusted-local-user threat boundary remains; compromised extensions/processes under that user are outside it. SecretStorage is an IDE API boundary, not a claim about every host's underlying keychain implementation.

## Manual smoke checklist (not executed this phase)

- Install the VSIX in supported VS Code; record editor version, OS and embedded Node version. Repeat separately in Cursor (local installation metadata observed: 3.33.23; not compatibility evidence).
- Pair, reject a wrong workspace, verify remote/untrusted/multi-root rejection; inspect with Next stopped after preparing the shared profile.
- Web-start → IDE attach → confirmed takeover → old Web cancellation denied; reverse this with an IDE-started task. Reconnect and verify no extra inference.
- Attach a saved range, change file before start and verify conflict; dirty/ignored/secret files must fail. No disk changes occur.
- Display HTML/script-looking model output as text; inspect messages for credentials/root leakage. Revoke grant, rotate refresh, restart Runtime, close/reopen panel and change workspace.

Authored pure bridge/location tests: `npm run build:protocol` then `npm run test:ide` under Node 26. Runtime control/context tests are in `tests/agent/`. Run only under an explicitly permitted verification workflow; current repository rules restrict this phase to end-of-phase lint/typecheck.

## M4 change review

Source now adds proposal mode, immutable native diffs and dirty-buffer guards. Rebuild/repackage the updated extension yourself under the allowed workflow; actual IDE/VSIX behavior remains unverified.

**Ask your project** → **Answer with reviewable file proposals** gives the model a proposal-only tool. Once its task completes, choose **Review file changes**, select a proposal and inspect the native before/after diff. Choose reject or approve, confirm the exact subject (including explicit delete) and approve in the Agent terminal. Runtime must be started with `--file-changes reviewed` to offer apply. Decisions contain only artifact ID/digest/current control revision, never proposed file bytes. The model is not resumed by an effect.

While connected, native host reports dirty saved-file paths on document changes and every ten seconds. Any registered dirty target/stale report blocks Web and IDE apply; expired reports do not silently mean clean. Closing/disconnecting an IDE leaves the guard in place. Reconnect that session, or save/close all affected editors then use explicit terminal `CLEAR_EDITORS`. Unconnected editors and hostile same-user processes are outside observable buffer state; save/close all affected buffers before terminal approval. See [M4 report](../../docs/phase-1-architecture/m4-report.md) for filesystem race and metadata limits. There are no project writes in the extension itself, no terminal executor, no automatic rollback and no timed lease/resume.

## M5 isolated command review

The new task mode **Answer with isolated test/build proposals** gives only a proposal tool. In **Review command execution**, inspect profile/snapshot/image/limits, then approve/reject; a second local terminal confirmation is required. Runtime must have an explicitly configured compatible local Docker image/socket. The extension has no shell/terminal executor or Docker credentials. OutputChannel displays bounded untrusted text; choose the command again to cancel/observe. Result source changes become separate M4 proposals. See [M5 report](../../docs/phase-1-architecture/m5-report.md). Actual IDE interaction and VSIX compatibility remain untested.

## M6 control and read continuation

While the owning task panel is open, the extension renews its 60-second control lease every 20 seconds. Panel close/suspension/network loss can expire authority and stop model/owned command execution. Reopen/attach retrieves history; choose **Take control** explicitly after expiry.

**Recovery / Continue** explains supported/unsupported state and prompts before a fresh model/context request. Only cancelled/interrupted pure read tasks with complete read checkpoints can create a new bounded attempt. It never replays old model streams, file effects or commands. All attempts share durable budgets. Unknown outcomes require disk/container inspection and native terminal `RECONCILE <task-id>`; effectful task continuation remains unsupported. See [M6 report](../../docs/phase-1-architecture/m6-report.md). Actual IDE host behavior remains untested.
