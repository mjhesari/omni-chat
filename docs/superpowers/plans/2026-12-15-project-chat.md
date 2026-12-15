# Project Chat Implementation Plan

**Goal:** Open a local folder from Projects without a workspace CLI command, then chat with a model and review/apply its file changes in that project.

**Architecture:** Reuse the existing authenticated local runtime, file tools, event stream and proposal review. The local Next server owns project runtimes, isolated by canonical folder identity and browser origin. Persist conversation links in task details and render task turns in one project chat.

**Tech Stack:** Next.js 16.5, React 19, local Node runtime, SQLite, existing agent protocol.

**Spec:** User request in this session: UI path entry, project/repository identity, project chat and changed-file visibility.

## Constraints

- Keep loopback authorization, origin/CSRF checks, file policy and exact-change approval.
- No lint, tests, typecheck or builds mid-phase. At phase end run only `npm run lint && npm run typecheck`; gateway/management suites do not cover this change.
- Preserve manually paired runtimes. Managed runtimes use UI approvals.
- Use existing colors/type and responsive RTL layouts.

## Review focus

- Invalid/missing folders fail without replacing the connected project.
- Reopening a canonical folder restores history; another folder cannot inherit its context.
- Concurrent opens cannot register duplicate runtimes for the same folder.
- Follow-up context is bounded, redacted, and scoped to the same workspace.
- Applied/pending/conflicted changes are distinguishable; application refreshes file content.

## Implementation (one phase)

- [x] Add a server-owned project runtime registry and CSRF-protected `projects/open`; expose folder/repository/branch metadata and managed-session state.
- [x] Add optional `previousTaskId` to read tasks; validate workspace scope and retain a bounded prior-conversation excerpt for follow-ups.
- [x] Replace terminal-first onboarding with folder entry and render a project workspace with chat, model controls, files and change reviews.
- [x] Document local UI startup, lifecycle and the remaining Node/platform requirements.
- [x] Inspect the full diff, then run lint and typecheck once. Fix failures and repeat only failed commands once.

## Verification outcome

Lint and typecheck completed successfully after one correction/retry each. Agent unit and browser scenarios were added/updated but not executed, following the session restriction to lint/typecheck and relevant gateway/management suites. No gateway or management behavior was changed.

## Follow-up phase: discover a folder from the system root

- [x] Add session/Origin/CSRF protected directory discovery before runtime pairing; list only directory metadata with bounded results and optional name/hidden-folder filters.
- [x] Add an inline folder picker with root/home shortcuts, parent and breadcrumb navigation, selection into the existing path field, keyboard focus and error recovery.
- [x] Add focused directory-discovery and folder-picker scenarios; update the startup guide.
- [x] Run lint and typecheck once after this phase; do not run unrelated suites or repeat earlier checks.

Folder discovery phase: lint and typecheck passed on the first run. Directory-discovery unit scenarios and the root-to-folder browser scenario were added but not executed under the current verification-command restrictions.

## Follow-up phase: reference session layout and usable project chat

Reference: user screenshot with a dark session canvas, central project/environment card, bottom message field, and project/model controls underneath. Preserve app RTL/i18n and existing file review in a toggleable inspector. Keep the existing icon system; no unrelated mascot asset is added.

Observed blockers: missing per-project gateway adoption hides the composer, model verification disables sending, and a separate unchecked context checkbox disables sending. Typing must remain available during connection loading/errors. Managed projects adopt the saved connection automatically; sending explicitly consents to bounded context and a synthetic tool check if needed. Verification remains mandatory in the runtime. Display actionable missing-connection, missing-model and tool-check errors instead of leaving the composer silently disabled.

- [x] Add testable connection/model preparation and refactor composer actions around it.
- [x] Match reference session structure; move project/model controls below input and make file/change inspector toggleable.
- [x] Update focused UI/unit scenarios and documentation.
- [x] At phase end run only lint and typecheck. No dev server/browser test commands under current repository restrictions; do not claim visual parity.

Session layout/model readiness phase: lint and typecheck passed. Added model-preparation scenarios and an editable-composer failure-state UI scenario; neither agent suites nor browser/live-model checks were run under the current phase verification restrictions. Visual parity is not claimed. Saved shared profile metadata was inspected without exposing credentials: it is active, uses gateway chat, and has an API key.

## Follow-up phase: existing combos and shared theme

- [x] Let project selection use the existing gateway model/combo inventory; preserve the exact selected target ID through tool checks and every inference turn.
- [x] Remove combo rejection from runtime listing, probing and membership checks; keep response validation, tool limits, profile revision checks and file-change approval.
- [x] Remove independent-model entry from project UI and use the app theme tokens instead of session palette overrides.
- [x] Update combo-only UI, client and native-runtime scenarios plus current documentation.
- [x] Run lint and typecheck once at the end of the phase; no unrelated suites or browser verification commands.

Combo/shared-theme phase: lint and typecheck passed. Added native combo-route verification/execution/revision and invalid-tool scenarios, combo-only client/UI coverage, and inherited-theme assertions. Agent and browser suites were not executed under the current command restrictions. Restart the development server to reload the compiled native runtime.

## Follow-up phase: Enter-to-send and repeated probe 409

Observed local state: the Next worker/runtime process predates the compiled combo-support update; persisted project state has no running/queued tasks or applying changes. Treat legacy combo-blocked capability responses as an outdated-runtime condition rather than repeatedly issuing probes. Refresh gateway revision/membership before preparing the exact selected target; retry only a changed-profile conflict once, never switch targets silently or bypass tool verification.

- [x] Enter submits once; Shift+Enter inserts a newline; IME composition, held Enter, empty/loading/busy states never dispatch duplicates.
- [x] Refresh capability data before preparation, handle one profile-revision race, and show a specific outdated-runtime explanation.
- [x] Update focused client and keyboard scenarios; run lint/typecheck once at phase end.
- [x] Apply the already compiled runtime fix by restarting the idle development server on its existing 127.0.0.1:3011 address.

Enter/probe phase: lint and typecheck passed. Restarted the verified idle Next development process using the same hostname/port and Node 26.5.1; the new server reported Ready and served /projects and session requests successfully. Keyboard/browser fixtures and live inference were not executed under the current verification restrictions. Reopening from recent projects restores the workspace after the in-memory BFF session reset.

## Follow-up phase: selected-workspace file access

Observed state: the latest project chat completed after one failed workspace_list call; native root listing and .gitignore reads succeed for the registered root and its device/inode still match. Existing path validation rejects conventional root spellings such as '.'.

- [x] Normalize standard root-list spellings to the registered workspace and support safe ./ prefixes for reads; preserve traversal, absolute-file, ignored/secret, link, root-identity and mutation checks.
- [x] Supply a bounded, redacted initial directory listing and explicitly document connected-workspace tools/path conventions in the model system context.
- [x] Add focused file/context cases and update current documentation.
- [x] Run lint and typecheck once after the phase; reload the idle development runtime so its compiled file tools and engine instructions are applied.

Workspace-access phase: lint/typecheck passed. Native directory and .gitignore reads of the registered real projects succeeded during diagnosis, confirming the roots remained readable and their identities matched. Added root-alias, canonical-read, escape/secret/link/mutation-boundary and bounded-overview scenarios; agent suites and live inference were not run. Restarted the owned development server with the newly compiled tools/instructions on port 3011; it reported Ready and served project/session requests.

## Follow-up phase: large-project inspection

Observed task 55febd26-3caf-4448-90f0-7fbcd5106457 is a persisted failed inspection with count=500. Its events progress through 500 and then fail without task.error. The generic walk throws on its 501st entry and the inspection catch discards the error.

- [x] Use a dedicated bounded inspection scanner (10,000 entries, 1,000 directories, depth 12, 20-second soft budget), keep existing file/search policy, and return honest partial results for budgets or skipped nested directories. Inspection listings use the native reader's 2,000-entry per-directory budget; over-budget root listings also return explicit partial results.
- [x] Persist/replay a structured summary, emit real failure codes, and display counts/coverage/skip reasons in the task page.
- [x] Add explicit fresh-inspection action; status refresh must keep replay semantics and never silently restart old tasks.
- [x] Add focused inspection scenarios, update docs, then run lint/typecheck once and reload the development runtime.

Inspection phase: lint and typecheck passed on the first run. Added scanner scenarios for projects beyond 500 entries, wide directories, every coverage budget, inaccessible paths, cancellation, persistence and safe failure events, plus UI coverage for replay versus fresh inspection; agent/browser suites were not run under the current verification restrictions. The idle owned development server was restarted on 127.0.0.1:3011 with the newly compiled runtime and reported Ready, serving /projects and session requests. The earlier failed inspection remains unchanged; no real-project inspection was started automatically.
