# M2 — read-only OmniRoute model agent

**Implemented 2026-12-09** after the user's next-stage instruction. The user separately authorized a small live synthetic check and selected `groq/openai/gpt-oss-20b`. No real user workspace was registered, real profile migrated, gateway visibility edited, or real project file read/sent during these live checks. M3 IDE integration and all project effects remain later scope.

## Delivered source

| Area | Actual implementation |
| --- | --- |
| Portable client | `packages/omniroute-client/{framing,targets,tools,transport,capabilities}.ts`: shared SSE framing/target normalization, fixed-path transport, strict tool-turn assembly and synthetic round-trip probe |
| Legacy compatibility | `lib/integration/chat-protocol.ts` wraps shared framing/targets with existing AdapterError semantics. `openAIText` remains text-only and rejects tools |
| Portable engine | `packages/agent-engine/{ports,context,loop}.ts`: injected model/tools/events/redaction/revision guard; serial complete turns, exact tool IDs/results, context/call/round/output bounds |
| Runtime tools | `packages/local-agent/model/tools.ts` uses the existing anchored reader for only `workspace_list`, `workspace_read`, `workspace_search`; relative source/range/raw-byte digest/truncation, untrusted-data labels and key redaction |
| Model authority | `model/gateway.ts`: live discovery, explicit probe, profile pinning, revision-scoped evidence, local-confirmed direct-model exception and availability recheck. Combos remain disabled |
| Shared configuration | Node-only `omniroute-client/node/{profile,operator}.ts`; `lib/server/agent/profile.ts`, `connection-settings.ts`, `/api/connection`: staged canonical profile adoption, private pointer, runtime-only canonical saves with terminal approval, unchanged unused legacy behavior |
| Runtime coordination | `local-agent/{runtime,server,cli}.ts`: same single-task coordinator for deterministic inspection and model work; request cancellation, safe public events/answer, bounded terminal confirmations and immediate REVOKE |
| Persistence | `storage/sqlite.ts` v1→v2 migration adds task mode/details; safe prompt/model/revision/answer and ordered events persist; original inspection defaults preserved; unknown newer schema fails closed |
| Web | `features/agent/model-task-panel.tsx`, updated task page/adapter/styles/errors: saved-profile adoption, independent model check, explicit quota/egress consent, plain-text answer, tool activity/cancel/refresh/replay, Persian/English and responsive layouts |

No framework/third-party dependency was added. The repository has four local npm workspaces: protocol, client, engine, runtime. `build:agent` compiles all and validates the fixed native helper. Normal Next prebuild compiles protocol/client only. There is still no `src/`, IDE package, write tool, command executor or general plugin loader.

## Boundaries

- Model starts require a paired session, exact profile revision, verified independent model and `allowWorkspaceContext:true`. The BFF keeps native credentials server-side, enforces Origin/CSRF on Agent POSTs and accepts no browser-provided gateway URL/key for adoption.
- Public discovery is the default. The [ADR-007 exception](adrs/007-explicit-direct-model.md) requires exact management membership/availability, cost consent, local terminal approval and a successful probe before an unadvertised direct model becomes selectable. Dispatch still enforces the gateway's inference-key policy. There is no combo override.
- Native profile actions revalidate the initiating credential after local confirmation and before probe rounds; revocation while approval is pending cannot authorize a later write. BFF adoption also checks the session before replacing its pointer. The model engine receives only an inference port; management-key access is confined to private configuration/operator lookup code. Profile values never become tool context, SQLite credentials or browser state.
- The parser requires one choice, bounded indexed calls, unique IDs, valid object arguments, supported terminal finish and `[DONE]`. The engine validates all calls before executing any. Partial/error/legacy/opaque-signature formats cannot authorize a tool. Plain reasoning text is not displayed or retained.
- Context includes bounded user text and explicitly requested sanitized tool results. The engine labels repository/tool material as untrusted; no repository instruction can enable writes/commands. Sensitive filename exclusions include common local credential stores. Redaction remains best effort rather than universal secret detection.
- Limits: 24,000 serialized context characters, 1,024 requested output tokens/turn, 6 model turns, 12 calls total/4 per turn, 120-second model task, 64,000 answer characters, bounded workspace excerpts/search. Context exhaustion stops; no implicit reduction or retry occurs.
- Safe answer/tool/status events are durable. Raw model transcripts/tool results stay in memory; no checkpoint resume exists. Browser detach does not start/cancel a task; explicit cancel/revoke/shutdown aborts owned requests. Crash recovery marks active tasks interrupted without model replay.

## Live evidence

1. Public model discovery with the configured inference key returned only 17 combos, including canonical/dual variants. No inference was issued by the initial public-membership guard.
2. The user selected the independent Groq model explicitly. A direct synthetic capability probe completed **two inference requests**, preserving the tool call ID and returned nonce. No filesystem tool was present.
3. The actual portable serial engine then completed **two inference requests and one synthetic read ToolPort invocation**. Its answer referenced the supplied constant `42`. This used fixed synthetic data in memory: **zero project files read/sent**. No live transcript/reasoning/credentials are included here.
4. The exact cause of the public omission was not established. Read-only inspection found `exposeCombosOnly:false` and empty model visibility allow/deny lists. No settings, key scopes, provider inventory or public visibility were modified. The implemented explicit direct-model route handles this distinction with local authority rather than changing gateway settings.

The paired browser/native tests separately exercise actual temporary filesystem tools using a synthetic gateway. The live checks exercise the actual parser/engine against a real model using synthetic tool data. They do **not** establish real-user workspace egress, general compatibility for all models/combos, Linux/Windows behavior or IDE support.

Contract sources: pinned [OmniRoute OpenAI compatibility guide](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md), [public catalog builder](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/src/app/api/v1/models/catalog.ts) and [exposure predicate](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/src/shared/utils/modelExposureList.ts). The compatibility guide's frontmatter predates the tag; the recorded live checks, not that page alone, establish support for this selected model.

## Verification

Source-level scope includes `tests/agent/{model-stream,engine,gateway-profile,model-runtime}.test.mjs` and existing M1 suites; browser tests are `tests/agent-ui/{agent,model-agent}.spec.ts`.

| Final check | Result |
| --- | --- |
| `npm run build:agent` | Protocol/client/engine/runtime TypeScript and fixed C helper build/self-check passed |
| `npm run test:agent` | 19 passed; fixtures run serially |
| `npm run test:agent:ui` | 8 passed across desktop/mobile, including staged adoption conflict/retry, explicit hidden-model approval, delegated settings save, English, axe and replay |
| `npm run test:ui` | 59 passed, 1 existing conditional mobile duplicate skipped; desktop sweep covers 320–1440 px |
| `npm run test:gateway` | 18 passed |
| `npm run test:management` | 16 passed |
| `npm run test:settings` | 6 passed |
| `lint`, `typecheck` | Passed |
| `check:adapters`, `check:gateway`, `check:management`, `check:settings` | Passed |
| Final production build | `npm run build -- --webpack` passed inside the restricted environment; standard Turbopack builds also passed earlier in M2 |
| Visual/build hygiene | Desktop/mobile screenshots inspected; zero known saved credentials found across 52 public build files; no private config/key/state/native runtime artifact in Next traces; documentation links and Git whitespace checks passed |
| Local preview | Restarted on the existing loopback port; `/projects` returned HTTP 200 with the page heading |

These comprise 126 passing automated cases and one existing conditional skip, plus pure check scripts, build and separately authorized live checks. A final restricted Turbopack attempt did not finish and was cancelled; the supported Webpack build completed without changing the default build script. Temporary automatic-approval service failures were resolved through bounded retries or the stricter sandboxed build, rather than bypassing permission checks.

The tests cover malformed/fragmented UTF-8/CRLF, multi-call assembly, duplicate IDs, missing finish/DONE, opaque/legacy rejection, argument allowlists, transcript order, denied tools, context exhaustion, cancellation, canonical-profile privacy/confirmation, hidden-model gates, source/key redaction, schema migration, native operation without Next, revision drift, reload/restart without inference replay, cookie/CSRF, desktop/mobile layout, English and axe checks.

The fixture approval race was synchronized by observing the pending confirmation; upstream cancellation tests now wait for the fixture to observe the request before cancelling. A browser check caught evidence metadata overwriting the public provider identity; the runtime now constructs an explicit safe projection and tests preserve that identity. Fresh native-helper launches also reached the unchanged three-second limit in some immediate post-compilation runs; build now validates the new helper before operation deadlines and the test harness runs fixtures serially. The OS-level source of that startup delay was not established. Reader limits remain fail-closed and unchanged.

## Remaining limits / next milestone

No project writes/diffs, terminal, IDE host, Git operations, control leases, checkpoint resume, automatic reconnect/backoff, task-history list, full Git ignore implementation, complete secret scanner, token estimator, provider-specific opaque replay adapter or automatic retention is implemented. Agent answers are escaped plain text. Short answers may be buffered until completion for credential redaction. Probe evidence is revision-scoped and is not a permanent guarantee of upstream behavior.

State/profile files are owner-only, not encrypted. Loopback HMAC remains the M1 OS-user trust boundary, not TLS/body-signed SSE or protection against a compromised local user. Local profile adoption is staged; recovery and reset precautions are in the [runbook](../local-agent.md). A stopped runtime permits reading adopted configuration for general chat but cannot authorize a settings save.

M3 would add an IDE adapter to this same engine/runtime. It remains unimplemented; no extension compatibility claim follows from M2.
