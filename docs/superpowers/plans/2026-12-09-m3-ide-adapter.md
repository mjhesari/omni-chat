# M3 IDE Adapter Implementation Plan

**Goal:** A local VS Code extension observes and controls the same bounded read-only tasks as the Web App without a Next server dependency.

**Architecture:** Keep the engine, filesystem policy and OmniRoute profile in the standalone Runtime. Extract a Node-only discovery/HMAC transport used by both native clients. The extension host owns pairing, workspace identity, credentials and consent; its CSP webview receives only safe task projections.

**Tech stack:** TypeScript, stable VS Code API, SecretStorage, esbuild CommonJS bundle, existing HTTP protocol/SQLite.

**Spec:** `docs/superpowers/plans/2026-12-08-omnidesk-phase-1.md`, M3; ADR-003.

## Constraints and review focus

- One explicitly registered local file workspace; reject remote, virtual, untrusted and ambiguous multi-root windows.
- No command execution, project writes, model probes, automatic IDE installation or new live inference during development.
- Revalidate trust/root before every action. Runtime independently matches root identity and reads/hash-checks attached references; never trust editor text as filesystem authority.
- No tokens, root paths, gateway credentials or arbitrary URLs in webview messages; allowlist action-only messages, textContent rendering, default-deny CSP.
- Attach/replay must not start a task. Explicit CAS takeover invalidates the previous controller; observers cannot cancel. Task deadlines and grant revocation remain effective.
- Per user AGENTS.md, write the entire phase before running checks. At the end run only lint/typecheck; gateway/management suites are unrelated. Author targeted cases but do not execute Agent/IDE/build/browser checks this phase. IDE host/VSIX/Cursor compatibility remains unverified.

## Tasks

- [x] Extract `packages/agent-client` discovery and signed transport; keep BFF session refresh in `lib/server/agent`. Add workspace binding and bounded task listing to Runtime.
- [x] Extend protocol/runtime/store with CAS control transfer and viewer-relative control projection; display explicit takeover in both clients. Control is persisted owner + task revision, with existing bounded task deadline; renewable expiring leases/checkpoint recovery belong to M6.
- [x] Add bounded source references to read tasks; resolve saved files through Runtime policy and hash-check before model egress. Engine accepts only Runtime-sanitized untrusted context.
- [x] Build `packages/ide-extension`: stable API manifest, SecretStorage session, native pairing/model/task pickers, saved selection, attach, CSP webview, disconnect and lifecycle cleanup. Package with a reproducible build/VSIX command; no auto-install.
- [x] Add security/control/context tests and manual IDE smoke instructions. Update M3 report, ADR and milestone status; clearly separate source implementation from execution evidence.
- [x] Run the allowed end-of-phase lint/typecheck command once. Fix failures and retry only a failed command once; report remaining failures without claiming unexecuted tests passed.

Final result: lint completed; the new package’s inherited compile paths caused TS6059 in pretypecheck. Corrected its JSON paths, removed only failed-build artifacts, and the single permitted `npm run typecheck` retry exited 0. No behavioral/IDE/package checks were run; remaining acceptance gates are listed in the M3 report.
