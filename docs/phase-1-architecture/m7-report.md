# M7 — local preview release audit

**Date:** 2026-12-10. **Disposition:** local-preview evidence assembled; all observed verification failures now have passing targeted confirmation. Full Phase 1 release acceptance remains blocked by scope gaps; no publication claimed. Source scope is tracked in [release matrix](m7-release-matrix.md).

## Prepared changes

- Final synchronous serialization guard in `packages/local-agent/security/effects.ts`, called after awaited checks immediately before native file/executor journal transitions. Blocks a task/effect that became active while prerequisites were awaited. New regression cases defer a preimage/snapshot read and introduce queued work/an applying journal.
- Unconditional anchored root validation in `recovery/service.ts` before continuing even list/search-only checkpoints with no retained file refs. Replacing the registered root fails before a new model request is allocated.
- Catch best-effort early container-cleanup rejection; authoritative awaited cleanup still returns an unknown/interrupted outcome. A fake Docker cleanup-failure case checks no unhandled rejection escapes.
- `tests/agent-ui/release.spec.ts`: two independent browser/controller sessions share review state, reject an immutable proposal, take control and approve a new proposal through local confirmation, replay without inference, and cancel/continue a pure read checkpoint. Fixture mutations are confined to a disposable workspace; new fixture endpoints do not exist in production Runtime.
- `scripts/ide-host-smoke.mjs`, `tests/ide-host/`: existing Cursor, temporary profile/extension directories and synthetic native Runtime. Check private VSIX install, packaged activation, commands/panel and native SecretStorage/transport, shared-task replay/takeover, saved/dirty context and IDE-started inspection. This does not test password/confirmation UI, full webview DOM/diff/approval flow, or VS Code product compatibility.
- VSIX packaging uses explicit filenames for code/README/manifest/media; no recursive project/state/config inclusion. Package is private `UNLICENSED`; no public distribution rights, Marketplace publication, signing or auto-update channel are established.

## Scope and security review

A bounded **local preview** is the maximum possible result of this gate. Original product scope still lacks in-app workspace creation/registration, Git status/branch/diff tools, multi-root selection and effectful task continuation. Other limits include single-file proposals, fixed Node/npm profiles, omitted dependencies, no retention/pruning and incomplete platform/editor matrices. Passing synthetic tests cannot make these implemented features. See [matrix](m7-release-matrix.md).

Secrets remain in server/native custody; browser uses session cookie/CSRF and IDE uses SecretStorage. Runtime state/snapshots contain project text and have no automatic retention/encryption policy. Loopback HTTP HMAC is not TLS or hostile-process isolation. Cooperative editor reports, the M4 final external-writer race and M5 trusted image/daemon/kernel boundaries remain material. No unrestricted shell fallback, default-enabled apply/executor, provider fallback, real workspace adoption or automatic effect replay is introduced.

M7 authorization explicitly permits final verification beyond AGENTS.md: Web/Agent/VSIX builds, fixture suites, an existing pinned Docker image and temporary editor profile. No live inference, image/editor download, actual project command execution, user-profile installation or publication is authorized/performed.

## Final gate record

Commands ran sequentially at the final gate, with bounded logs and the original limit of one retry per failed command/suite. After two UI cases exhausted that limit, the user explicitly authorized one additional targeted execution of each corrected case; both passed. No successful suite was rerun wholesale. Source inspection used codebase-memory readiness/coverage first; project was unindexed, so direct bounded source reads were used. Independent runtime and scope reviews were read-only.

## Execution record

| Gate | Observed result |
| --- | --- |
| ESLint / TypeScript | Lint initially rejected one unused test-only suppression; removed, single lint retry passed. Typecheck passed. Later UI/fixture corrections were covered by production TypeScript build; lint was not looped. |
| Production Web build | First sandbox compiler stalled and was stopped (130); the one retry outside sandbox passed. Subsequent builds were necessary after accessible-label source corrections; the latest build passed, including TypeScript. No live gateway settings were used. |
| Agent build | Passed, including native helpers. |
| Adapter/gateway/management/settings contract scripts | All four passed with mock/temporary fixtures. |
| Full Agent suite | 62 passed, no failures/skips. Includes the three new blocker regressions and explicit existing-image Docker tests. |
| Pure IDE bridge/location/context suite | 3 passed. Node emitted a module-type performance warning; no functional failure. |
| VSIX build/package | Passed; explicit archive entries inspected. See [artifact manifest](m7-artifacts.md) for hash and version inventory. |
| Actual Cursor temporary host | Passed: package 3.33.23, API 1.147.0, embedded Node 24.22.1; private install, activation/commands/panel, SecretStorage, shared native task replay/takeover, dirty buffers and IDE inspection. Profile removed. |
| General Web UI | Initial 58 passed / 1 failed / 1 deliberate skip. The mobile help test assumed a topbar button hidden by the mobile layout. Its first retry reached the menu but missed the version suffix in the accessible name. Corrected menu selector passed the explicitly authorized final targeted run: 1 passed. All 59 non-skipped unique cases now have passing evidence; the deliberate skip remains. |
| Gateway browser suite | 18 passed. |
| Management browser suite | 16 passed. |
| Settings browser suite | Initial 5 passed / 1 failed: English workspace link name did not match visible text. First explicit label revision still failed. Current fix uses natural visible link content when expanded and an explicit name only when collapsed. The explicitly authorized final targeted English persistence/accessibility run passed: 1 passed. All 6 unique cases now have passing evidence. |
| Agent browser suite | Initial 6 passed / 6 failed (ambiguous inspector headings, stale built accessible label, fixture pairing rate shared across scenarios). Test headings now select H1; fixture resets its Runtime between scenarios without weakening production rate limits. Only the six failures were retried; all 6 passed, giving passing evidence for all 12 unique cases. |

No successful suite was repeated wholesale. Builds after production markup changes were prerequisite artifacts for failed-UI retries, not new unrelated checks. Logs stay in temporary files with synthetic data; this report records outcomes rather than full logs. No live model or actual project effects, image/editor downloads, main-profile extension installation or publication occurred.

The separately authorized final commands were `npm run test:ui -- tests/e2e/accessibility.spec.ts --project=chromium-mobile --grep 'chat details and help dialogs'` and `npm run test:settings -- --project=settings-desktop --grep 'English persists'`. Both exited 0, sequentially against the corrected production build. Temporary logs: `/private/tmp/omnidesk-m7-web-ui-final.log` and `/private/tmp/omnidesk-m7-browser-settings-final.log`. No unresolved observed test failure remains; the scope and evidence gaps below remain open.

## Integrated evidence and remaining gates

The actual production Web BFF/Runtime fixture passed two independent browser sessions sharing immutable proposal review, reject, explicit takeover, local approval/apply and reload without inference replay; cancelled read checkpoint continuation created a fresh attempt on desktop/mobile. A real Cursor host independently exercised the same native Runtime protocol, SecretStorage and cross-client task authority. These are meaningful separate integration paths, **not** a claim of the complete Web-and-editor model→diff→apply→container→resume sequence in one shared live session.

Actual IDE manual password/approval/diff UI, cross-editor full effect workflow, VS Code product, Linux/Windows Runtime, resource-exhaustion/failure matrices and real-provider compatibility remain outside current evidence. Full Phase 1 still lacks Git context, in-app workspace creation, multi-root choice and effect-capable recovery; no scope exception has been accepted for them. Retention/public-distribution work also remains open. The [scope matrix](m7-release-matrix.md) is the authoritative claim boundary.
