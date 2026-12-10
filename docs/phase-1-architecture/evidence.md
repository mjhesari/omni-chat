# Evidence and planning verification

**M6 update:** bounded pure-read continuation, shared attempt budgets, controller leases and native unknown-effect reconciliation now have source implementation. See [M6 report](m6-report.md) for supported/unsupported modes and actual evidence; older absence statements remain historical.

**M5 update:** opted-in command proposals and explicitly confirmed isolated Node/npm profiles now have a bounded implementation; Docker/image provisioning is manual and default-off. See [M5 report](m5-report.md) for actual evidence/limits; older absence statements below are historical.

**M4 update:** opted-in model proposals and reviewed single-file effects now have source implementation. See [M4 report](m4-report.md) for actual scope, explicit default-disabled apply, cooperative editor guards, filesystem limits and final fixture evidence; broader baseline absence statements are historical.

**Historical planning/M0 evidence below.** Subsequent source changes and test results for the user-requested next stage are recorded in the [M1 report](m1-report.md). Earlier immutability/absence claims refer to their original planning checkpoint.

The next user-authorized M2 work and live synthetic checks are documented in the [M2 report](m2-report.md), including the explicit selected-model exception and exact test scope.

## Current implementation evidence

Inspected the root directory inventory, `AGENTS.md`, package/TypeScript/Next configuration, existing application routes, chat components/state, browser adapters/persistence, server transport/configuration/management handlers, protocol/mappers and test definitions. Read the three requested architecture-audit documents plus relevant live/settings/integration guides. Earlier guides contain historical contradictions; current source wins.

| Finding | Direct source |
| --- | --- |
| Root Next app; no alternate backend framework | [package.json](../../package.json), [app tree](../../app), [tsconfig.json](../../tsconfig.json) |
| Request-time modes/provider remount | [workspace layout](../../app/(workspace)/layout.tsx) |
| Browser-owned general history and generation | [chat provider](../../features/chat/chat-provider.tsx), [storage hook](../../features/chat/use-workspace-storage.ts) |
| Text-only payload and request cancellation | [server transport](../../lib/server/omniroute.ts), [chat route](../../app/api/chat/route.ts) |
| Tool-call deltas rejected | [openAIText](../../lib/integration/chat-protocol.ts) |
| In-app private config; revision/keys/destination rules | [configuration](../../lib/server/connection-settings.ts), [connection route](../../app/api/connection/route.ts) |
| Local Host/Origin guard, no user account implementation | [authorizeLocal](../../lib/server/omniroute.ts), [API inventory](../../app/api) |
| Narrow management writes, not a tool executor | [actions](../../lib/server/management-actions.ts), [review UI](../../features/management/management-editor.tsx) |
| Existing synthetic verification | [scripts](../../scripts), [gateway tests](../../tests/gateway/chat.spec.ts), [management tests](../../tests/management/management.spec.ts), [settings tests](../../tests/settings/settings.spec.ts) |

Codebase-memory index/coverage requests reported project unindexed. Absence claims are scoped to inspected runtime/configuration and package dependencies; a development skill directory is not evidence of runtime capabilities. No live credentials/environment contents were read and no gateway/model request was made for this plan.

## Primary external references checked on 2026-12-08

These support platform constraints, not current OmniDesk functionality. Runtime/framework versions remain implementation gates.

- [OmniRoute pinned public compatibility guide](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md): tools/tool results are part of the gateway contract where provider support exists; tag contains older version frontmatter. It does not prove this deployment's tool round trip.
- [Chrome Local Network Access](https://developer.chrome.com/blog/local-network-access) and [MDN LNA](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Local_network_access): browser-to-local connectivity has permissions/secure-context/mixed-content constraints. Same-origin BFF is our design inference for the confirmed local topology, not an external requirement.
- [VS Code webviews](https://code.visualstudio.com/api/extension-guides/webview): message-based custom UI and CSP/resource constraints; [Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust): workspace execution trust gating.
- [VS Code API](https://code.visualstudio.com/api/references/vscode-api): SecretStorage for extension-host credential custody; [built-in commands](https://code.visualstudio.com/api/references/commands): diff view; [remote extension hosts](https://code.visualstudio.com/api/advanced-topics/remote-extensions): locality cannot be assumed across all workspace modes.
- [Docker security](https://docs.docker.com/engine/security/), [run options](https://docs.docker.com/reference/cli/docker/container/run/), [resource constraints](https://docs.docker.com/engine/containers/resource_constraints), [none networking](https://docs.docker.com/engine/network/drivers/none/): building blocks for a proposed executor; approval and containment still need application design/testing.
- [Node SQLite reference](https://nodejs.org/api/sqlite.html): APIs/stability depend on runtime release; do not choose a driver solely from the Next engine floor. A standalone version/driver spike is required before implementation choice is locked.

The attempted Cursor configuration documentation was unavailable through the research tool. We do not assert a certified version matrix or marketplace distribution path; stable VS Code subset plus actual Cursor VSIX testing is the proposal. No secondary/forum claim is used as a compatibility guarantee.

## Verification scope

Fresh planning verification covers source/config immutability, documentation links, deliverable coverage and the user's scope constraints. No application code, dependency manifest/lockfile or migration is changed; no new runtime/package directories are created. This task does not rerun live inference, browser/build tests or sandbox experiments and makes no fresh pass claim for them. Acceptance tests in the implementation plan are future work, not tests performed now.

## Subsequent approved M0 evidence

The [M0 report](m0-report.md) records the later scoped work: a standalone synthetic probe, 28 passing checks, observed host/tool versions and explicit closed gates. Its temporary fixture tests do not change the original audit into a claim of production pairing, tool execution or cross-platform safety. Existing app/configuration files remain unchanged; the added probe is not imported by the application.

## M3 source work — 2026-12-09

Source inspected/changed: shared `packages/agent-client`, stable API `packages/ide-extension`, protocol/runtime/store control/context and Web shared task views; see [M3 report](m3-report.md). Structural graph lookup reported no project index, so direct source reads were used. Stable APIs (`SecretStorage`, `env.remoteName`, workspace trust/change events) were checked against installed official `@types/vscode` 1.95.0 declarations. Online official documentation requests failed technically; no online behavioral claim is based on them. Cursor local app package reports 3.33.23; no editor was launched. New Agent/IDE tests were authored but not run, and no VSIX, application/full-Agent/extension build or inference was executed under the updated AGENTS verification rule. The existing pretypecheck hook compiled protocol/client/native-SDK packages as part of the permitted final command; [M3 report](m3-report.md) records the corrected initial compile-path failure and successful single typecheck retry.

## M4 final evidence — 2026-12-09

User explicitly authorized end-of-phase Agent build and synthetic file-change fixtures. Static checks and Agent build exited 0; 27 unique relevant Agent cases passed after retrying only three EPERM loopback cases once with local-listener access. All mutation/model fixtures were temporary/fake. No live inference or real workspace effect occurred. See [M4 report](m4-report.md) for exact test scope and residual POSIX/editor limitations. Structural graph lookup again reported this project unindexed; source reads were used.

## M5 final evidence — 2026-12-09

User explicitly authorized final temporary/synthetic/container checks without image provisioning or real-workspace execution. Static checks and Agent build exited 0; 31 relevant cases passed, then two explicitly opted-in real-container cases passed against an existing full image ID. Fixtures covered Node tests/npm build, no network/live-root mounts, resource flags, nonroot/read-only rootfs, cancellation/descendants and output bound. No credentials/ENV values were output, image downloaded/built or actual user source executed. See [M5 report](m5-report.md) for exact image identity and remaining platform/editor/security limits. Structural graph again reported this workspace unindexed; direct source reads were used.

## M6 final evidence — 2026-12-09

The user explicitly approved final Agent build and temporary synthetic recovery/lease checks. Static checks/build exited 0; 47 unique relevant cases now have passing evidence after updating one historical takeover expectation and retrying only that file once. Native fake-gateway coverage includes concurrent deduplicated resume, no inference on replay/takeover, source/profile validation and expiry; related effect fixtures verify lease gating/owned-executor abort. No live model, Docker/image change, production app/VSIX build or actual editor/browser test occurred. See [M6 report](m6-report.md). Structural graph lookup reported the project unindexed, so direct source reads were used.

## M7 current evidence — 2026-12-10

Independent Runtime review identified three concrete issues (final async effect guards, empty-checkpoint root validation, cancellation cleanup rejection); fixes and regressions passed in the current 62-case Agent suite including existing-image Docker. Four contract scripts, pure IDE tests, production/Agent/VSIX builds and actual Cursor disposable-host smoke have passing evidence. Browser gateway/management/Agent suites passed their recorded cases. After separate explicit authorization beyond the original retry cap, the corrected mobile-help and English-settings cases each passed their final targeted run; no unresolved observed verification failure remains (one deliberate general-UI skip remains). Full Phase 1 scope remains incomplete. Exact outcomes, retry history, artifact hash and editor/version boundaries: [M7 report](m7-report.md), [matrix](m7-release-matrix.md), [artifacts](m7-artifacts.md). No live model, image/editor provisioning, main-profile installation or publication occurred.
