# Real OmniRoute text chat

**Connection and language update:** configure the gateway directly at Settings → Connection; saved app settings override environment bootstrap values. Persian and English are supported. See [the current settings guide](settings-and-language.md), which supersedes environment-only configuration instructions below.


**Subsequent update:** real management, analytics, logs and narrow mutations now use `OMNIDESK_MANAGEMENT_MODE=gateway`; see [live management](live-management.md). Inactive-management statements below describe the earlier chat-only stage.

Implemented and checked on 2026-12-08 against the installed/running OmniRoute **3.8.53**. This extends the completed Mock prototype. The [Plan 9 report](omniroute-integration.md) and [Plan 10 QA report](qa-report.md) remain historical records of their original scopes.

## Enabled scope

The chat picker reads `GET /v1/models` through OmniDesk's server. Sending, editing-and-resending and regenerating use `POST /v1/chat/completions` with `stream: true`. Only text is supported. Models retain their exact invocation IDs; records with `owned_by: combo` are displayed as combos. Their members, routing strategy, provider health and actual fallback trace remain unknown. Listing a target is not evidence that every generation parameter is supported.

The protocol follows the pinned [OmniRoute compatibility guide](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md) and [chat route](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/v1/chat/completions/route.ts). The guide's version frontmatter is older than the matching release's OpenAPI; see the original evidence report for that distinction.

Provider/model/combo **management pages**, local combo editing/previews, connection-test simulations, analytics and logs still use their explicitly labeled Mock adapters. They do not receive live chat records or fabricated live usage. Starting a Mock catalog target in real chat is rejected; local prototypes are absent from the real picker. Management access remains outside this change; the original supplied credential received 403 on those endpoints.

## Local configuration

Use an ignored `.env.local` file, or equivalent server environment:

```dotenv
OMNIDESK_CHAT_MODE=gateway
OMNIROUTE_BASE_URL=http://127.0.0.1:20128
OMNIROUTE_API_KEY=<your-inference-key>
OMNIDESK_APP_ORIGIN=http://127.0.0.1:3011
```

The authorized local setup is already configured in `.env.local` with owner-only permissions. The actual credential is not included in this document or `.env.example`. Do not overwrite an existing `.env.local` just to copy the example.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3011
```

Open **http://127.0.0.1:3011/chat**. For production mode, run `npm run build`, then `npm run start -- --hostname 127.0.0.1 --port 3011`. Restart after changing server environment settings. Use the configured hostname and port exactly; `localhost` and `127.0.0.1` are different origins. Set `OMNIDESK_CHAT_MODE=mock` to use the original sample workspace. An unknown mode fails configuration rather than silently choosing a fallback.

The base URL is a deployment root with no path, query, fragment or URL credentials. It is read only on the server; browser-saved connection settings cannot redirect inference traffic. Unexpected upstream redirects are refused. The browser sees only same-origin `/api/chat/models` and `/api/chat`; no upstream Authorization header or API key is returned.

This is a **local personal integration**, not a public multi-user service. Start it bound to loopback. The BFF requires a configured loopback app origin, validates the incoming Host, and rejects cross-origin requests; POST also requires the exact Origin. Next's internally reconstructed request URL is not treated as the external origin. Public hosting needs an actual user authentication/authorization layer before exposing credential-powered endpoints.

## Data and stream behavior

- Real conversations use `omnidesk.gateway-workspace.v1`; Mock conversations remain in `omnidesk.workspace.v1`. Activating real mode does not import or transmit sample history. Both stores remain browser-local; there is no cloud sync. Preferences and favorites retain their existing separate stores.
- A fresh real workspace starts with an empty conversation. New conversations use the saved available default target, or the first returned target. If an existing conversation's target disappears, sending is disabled until the user explicitly chooses a listed target.
- Each send includes the current conversation's text history and optional system prompt. Local IDs, timestamps, attachment metadata, demo scenarios and unrelated conversations are omitted. Failed/stopped assistant text is not included in later requests; it remains visible locally. The UI explains that sending transmits text to OmniRoute.
- The server independently validates and reconstructs `model`, text messages, optional system message, temperature, `max_tokens` and `stream`. It checks the exact target against a fresh model list before inference. There are no tool definitions, uploads, media actions or automatic tool execution.
- Request bodies are bounded to 512 KiB, at most 200 history messages and 250,000 history characters; each message is at most 64,000 characters. Generation parameters retain the UI's existing limits. Oversized conversations fail visibly without silently dropping history. Model-list reads are bounded to 2 MiB and 10 seconds. Chat has a 120-second total deadline, including setup; response text is bounded to 64,000 characters to match persistence limits.
- Upstream status and content type are checked before response streaming. SSE parsing handles split UTF-8, split CR/LF lines, multiline data, keepalives, role/usage frames and `[DONE]`. A truncated stream or a structured error is a failure even after partial text. Usage and reasoning metadata are not presented as measured statistics. Returned tool calls are unsupported, never executed.
- OmniDesk emits a small normalized SSE protocol (`text`, `done`, `error`) to its client. Error codes map to fixed Persian messages; upstream bodies, private diagnostic text, headers, URLs and stacks are not forwarded. A real failure never produces canned text.
- Stop, switching conversations or unmounting the chat provider propagates cancellation from browser to server to the upstream fetch. Partial text is kept as stopped. Reload recovers interrupted messages as stopped. Navigating to another workspace section can keep the current conversation generating in the shared provider. There is no automatic inference retry or replay; pressing Retry, Regenerate or Save-and-resend explicitly creates a new inference request. Aborting transport does not guarantee that every upstream provider immediately stops work or billing.

## Validation

```sh
npm run check:adapters
npm run check:gateway
npm run lint
npm run typecheck
npm run build
npm run test:ui
npm run test:gateway
```

`check:gateway` is deterministic and uses synthetic credentials with intercepted fetch. It covers framing, cancellation, exact-ID and field allowlists, validation/body bounds, origin/Host checks, upstream status/MIME failures, safe errors and client transport isolation.

`test:ui` explicitly forces Mock mode and uses port 3010. `test:gateway` exercises the production BFF and client on port 3012 against a synthetic loopback gateway on 20129, using `fixture-only` credentials. Both suites start/stop only their owned test services. The real gateway on 20128 and other apps are not touched. Run the suites sequentially because their generated result directory is shared.

The real-transport browser suite covers desktop/mobile success, exact request parameters, separate persistence, axe/overflow checks, stop reaching the synthetic upstream, no reload replay, rate limiting, malformed MIME, truncated/mid-error streams, denied models, explicit retry, empty text and cross-origin rejection.

Live checks used two non-sensitive prompts through the actual browser → OmniDesk → OmniRoute path: a 64-token response on `free-code` returned **«اتصال برقرار است.»**; a second response was stopped after text arrived on a 390 px viewport, retained partial output and survived reload with exactly one browser inference POST. There were no browser runtime errors or horizontal mobile page overflow. No management mutation or remote deployment was performed.

Final validation against the completed implementation:

| Check | Result |
| --- | --- |
| Production build, TypeScript, ESLint | Passed |
| Mock architecture/adapter contracts | Passed; no network |
| Gateway protocol/server/client contracts | Passed; synthetic intercepted transport |
| Real-transport Chromium desktop/mobile suite | **18 passed**, 0 failed (16 seconds); synthetic upstream |
| Existing Mock regression suite | **59 passed**, 1 intentional duplicate viewport-matrix skip, 0 failed (2.1 minutes) |
| Automated accessibility | Zero axe violations in the scanned Mock routes/states and real-transport chat test |
| Final visual checks | Desktop 1440 px and mobile 390 px passed; real picker contained 16 targets and no Demo targets |
| Credential handling | Exact-value scan passed across 162 source/document/test/client artifact files, including 33 static client files; `.env.local` is ignored with mode `0600` |
| Whitespace | `git diff --check` passed |

The test-owned services on ports 3010, 3012 and 20129 stop after their suites. The connected local app is left running on 3011 for review. Firefox, WebKit, assistive technology, public hosting, maximum-size real histories, provider-side abort/billing behavior and live management/report data are not validated by these checks.
