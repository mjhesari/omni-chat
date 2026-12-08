# Evidence and planning verification

**Historical planning/M0 evidence below.** Subsequent source changes and test results for the user-requested next stage are recorded in the [M1 report](m1-report.md). Earlier immutability/absence claims refer to their original planning checkpoint.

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
