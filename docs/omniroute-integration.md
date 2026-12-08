# OmniRoute integration readiness — Plan 9

**Historical Plan 9 snapshot.** Real text chat was subsequently implemented; see [the live chat guide](live-chat.md) for current activation, validation and scope. Management/report adapters remain Mock.

Reviewed on 2026-12-08. OmniDesk remains explicitly in Mock mode. This document records verified evidence and the contract for implementing a real adapter; it does not claim that real chat, administration, analytics or logs are wired into the UI.

## Version and evidence

The installed `omniroute` package at `/opt/homebrew/lib/node_modules/omniroute` declares **3.8.53**, with repository `cheaper-inference/OmniRoute`. The matching [release package](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/package.json) and [OpenAPI](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/docs/openapi.yaml) were checked. The installed build's route manifest also contains the reviewed handlers. Do not substitute another similarly named gateway or a moving `main` branch for this release.

After the operator started the gateway, `http://127.0.0.1:20128/api/health` returned `200` with `status: ok`. The gateway's own `/openapi.yaml` returned `200`, advertised **3.8.53**, and matched the installed public specification byte-for-byte. The prose [API reference](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/docs/reference/API_REFERENCE.md) has older frontmatter (3.8.52), and the [protocol guide](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md) says 3.8.51; the pinned OpenAPI and matching route implementation take precedence when details differ.

Fingerprint evidence (SHA-256, public package/build files only):

| File | Digest |
| --- | --- |
| Installed `package.json` | `93f13a16097b18c90ff0f0e9e15208d3aedd1c542f6562a11eeaf93dc4893ff5` |
| Installed **and served** `dist/public/openapi.yaml` | `0caaa002733cc8d357ff3f5ecbaf9b92680848476a6e1bf7bbd5029a4e44bfcb` |
| Installed `dist/.build/next/server/app-paths-manifest.json` | `4b5154bbde948d7f89c426cd0eac19084b750c3237f7804b102bae13d1ca584f` |

These are point-in-time observations, not a guarantee about a future deployment. The liveness result alone does not establish version, provider health, authentication, model support or inference readiness. The [health handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/health/route.ts) intentionally exposes only liveness and time.

## Actual read-only checks

The operator supplied a credential for verification. It was passed through non-echoing process input, used only in process memory for fixed loopback GET requests, and was not placed in source, browser state, command arguments or report files. Only statuses and response field names were recorded. No chat request, provider test, management write, credential import or inference was performed.

| Request | Without credential | With supplied credential | Conclusion |
| --- | --- | --- | --- |
| `GET /api/health` | 200, `status/timestamp` | Not needed | Liveness verified |
| `GET /openapi.yaml` | 200, version 3.8.53 | Not needed | Deployment specification verified |
| `GET /api/monitoring/health` | 200, public projection | 200, same projection | Only `status/setupComplete`; authenticated health details remain unverified |
| `GET /v1/models` | 401 | 200, 16 rows | Public model-list authentication and envelope verified |
| `GET /api/models?withLimits=1` | 401 | 403 | Management permission denied; payload not verified |
| `GET /api/providers` | 401 | 403 | Management permission denied; payload not verified |
| `GET /api/combos?limit=1&offset=0` | 401 | 403 | Management permission denied; payload not verified |
| `GET /api/usage/analytics?period=day` | 401 | 403 | Management permission denied; payload not verified |
| `GET /api/usage/call-logs?limit=1&offset=0` | 401 | 403 | Management permission denied; payload not verified |

A 401/403 is **not** an empty report or evidence that the route does not exist. The public model response is `{ object, data }`; observed model fields include `id`, `owned_by`, `context_length`, token limits, modalities and `capabilities`. Their values were not copied into fixtures. Listing a model does not establish successful generation or uniform feature support.

The installed rewrite manifest maps `/v1/:path*` to `/api/v1/:path*`. The table above uses the public alias for model verification. Keep the deployment root (`http://127.0.0.1:20128` here) separate from an SDK base URL ending in `/v1`; management paths are rooted at `/api`, not appended to `/v1`. A different reverse-proxy prefix must be verified explicitly.

## Endpoint inventory

`lib/integration/omniroute-evidence.ts` records the version, source links, observed statuses and capability map. “Source-reviewed” means the handler was read at tag `v3.8.53`; “documented-and-packaged” means the OpenAPI operation and installed handler manifest agree. Neither implies successful authenticated access or an enabled OmniDesk adapter.

| Purpose | Canonical path | Evidence | Remaining work |
| --- | --- | --- | --- |
| Liveness | `GET /api/health` | Source + live 200 | No version or capability inference |
| Detailed health | `GET /api/monitoring/health` | Source + public projection | Verify management access and detailed response |
| Public models | `GET /api/v1/models` (alias `/v1/models`) | OpenAPI + packaged handler + live 200 | Normalize exact IDs/modalities; verify usable chat target |
| Management models | `GET /api/models` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/models/route.ts) + OpenAPI | Permission, authenticated sample, optional `withLimits` mapping |
| Provider connections | `GET /api/providers` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/providers/route.ts) + OpenAPI | Permission and allowlisted grouping of connection rows |
| Combo collection | `GET /api/combos` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/combos/route.ts) + OpenAPI | Permission, pagination, structured steps and invocation-target mapping |
| Usage summary | `GET /api/usage/analytics` | OpenAPI + packaged handler | Permission; `period=day/week/month`; prove filter and coverage semantics |
| Paginated requests | `GET /api/usage/call-logs` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/usage/call-logs/route.ts) + OpenAPI | Permission; normalize filters, counts and offset/limit semantics |
| Request detail | `GET /api/usage/call-logs/{id}` | OpenAPI + packaged handler | Not probed; identifier correlation, authorization and payload policy |
| Recent requests | `GET /api/usage/request-logs` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/usage/request-logs/route.ts) | Not probed; this handler reads a recent 200-entry window, not complete usage |
| Recorded combo trace | `GET /api/usage/combo-trace/{id}` | OpenAPI + packaged handler | Not probed; correlate only recorded request data |
| Streaming chat | `POST /api/v1/chat/completions` | [Handler](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/v1/chat/completions/route.ts) + OpenAPI | No live inference performed; verify text/SSE/error/cancellation before activation |

The combo collection implements POST and the release documents provider/combination mutations. **No management write adapter is implemented or activated here.** Local prototype validation is not a substitute for the release's structured combo schema. Guessed paths such as a generic `/api/status`, `/api/version`, `/api/logs` collection or `/api/usage` collection are not selected integration endpoints.

## Application boundary

```mermaid
flowchart LR
  UI[Features and components] --> Ports[WorkspaceAdapters]
  Ports --> Mock[Explicit Mock adapters]
  UI --> Proto[PrototypeWorkspace]
  Proto --> Local[Sample seeds and educational previews]
  UI --> Browser[Validated local storage adapters]
  Future[Future server adapter] -. verified configuration .-> Gateway[OmniRoute]
```

- `lib/types/adapters.ts` defines application ports, separate from version-specific wire schemas. `lib/adapters/index.ts` is their composition root. Request content is separate from optional demo controls; a real implementation must never serialize the `demo` argument.
- `createWorkspaceAdapters("mock")` selects the prototype explicitly. Requesting `"gateway"` currently throws `AdapterError("not_configured")`. A saved browser URL, successful liveness check, returned model list or changed environment value never silently selects real mode. Real failures must never fall back to canned text.
- UI modules no longer import Mock implementations. `lib/adapters/prototype.ts` separately exposes sample seeds and route previews. It is explicitly Mock, returns isolated fixture copies and cannot perform gateway writes. Browser-local combo overrides remain separate from remote combo records.
- Conversation construction, prompt categories, starter text and combo display helpers live outside Mock implementation files. Existing browser storage schemas and behavior remain compatible.
- `AdapterError` has fixed UI-safe messages for unavailable, unconfigured, authentication, permission, network, timeout, rate-limit, invalid-response and unsupported states. Do not expose upstream bodies, stack traces, request headers or credential-bearing URLs through errors.

## Mapping and fallback contract

| Feature | Current behavior | Real-adapter requirement |
| --- | --- | --- |
| Chat | Canned Mock stream | Exact gateway model ID, explicit text-only request mapping, verified inference and cancellation |
| Models | Mock catalog | Preserve exact IDs; parse optional limits/modalities/capabilities; absent data remains unknown |
| Providers | Read-only fixtures | Whitelist fields and group connections explicitly; listing an account is not provider health |
| Combos | Fixtures and local prototypes | Separate UI record ID from the verified invocation target; preserve structured/unknown strategies |
| Analytics | Complete fixed sample dataset | Fetch authorized aggregate summaries with explicit coverage; never sum one log page as total usage |
| Logs | Sample rows and local pagination | Authorized server pagination/filtering; distinguish empty, forbidden, unavailable and malformed data |
| Trace | One authored sample trace | Show only correlated, recorded steps; never infer from members or Preview |
| Combo editing | Local Prototype only | Remains local until management authorization, versioned schema and writes are implemented |
| Provider editing | Unavailable | Remains unavailable |
| Attachments | Name/size chips only | No upload or model-support claim; require a separately verified endpoint and modality |

`lib/types/gateway-read.ts` defines a **proposed**, not yet activated, normalized read contract: aggregate `UsageSummary` is separate from `RequestLogPage`, with explicit complete/partial/unknown coverage and optional totals/continuation. Request payload needs a separate authorized reveal. Unsupported query combinations must return `unavailable/unsupported_filters`, not fabricated totals or an empty page. The existing complete-record Mock analytics adapter cannot be used as a pagination abstraction for real data.

The real mapper must allowlist response fields; provider responses can contain account or credential-related fields that do not belong in OmniDesk. Missing tokens, latency, request IDs and trace data remain missing; recorded zero remains zero. Never infer total tokens from input-only data, or a real health status from fixture metadata.

## Authentication and server integration

The [protocol guide](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md) defines the inference Bearer key surface. The separate [management guard](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/lib/api/requireManagementAuth.ts) checks management authority and does not accept URL-borne credentials. A valid inference key is not automatically a management key, as the live 200/403 results demonstrate. Do not work around denied permissions using local gateway token files or browser sessions.

For actual wiring, use a server-only transport behind OmniDesk's own authorized surface. Keep credentials out of `NEXT_PUBLIC_*`, React props, client bundles, URLs and browser storage. This plan does not install or persist the supplied key; the UI key field remains a disabled placeholder. Use an explicit server-configured deployment root, validate its allowed origin, and refuse unexpected redirects. The browser's saved base URL is display configuration, not authority to fetch arbitrary destinations.

Forward cancellation across browser → server → gateway. Before streaming, validate non-2xx status and content type. For SSE, handle split UTF-8 chunks, split events, comments/keepalives, `data:` frames and `[DONE]`; keep usage optional and handle a structured mid-stream error separately from HTTP status. Whitelist outgoing text fields (`model`, mapped messages/system prompt, supported generation parameters and `stream`); never spread Conversation, attachments, local IDs, demo controls or credentials into a request body. Do not execute returned tool calls automatically. Confirm model/endpoint support before exposing tools or media. A stopped/failed stream must not be replayed automatically, since a retry can create another inference request.

## Validation and remaining activation work

Run:

```sh
npm run check:adapters
npm run lint
npm run typecheck
npm run build
```

The adapter check enforces literal import/direct-network boundaries in `features/` and `components/`, explicit mode rejection, contract fixtures, demo isolation, cancellation, unavailable-vs-empty handling, isolated seeds and valid evidence references. It uses the existing TypeScript dependency and makes no network requests. It is an architecture guard, not a security sandbox or proof about arbitrary dynamically generated code.

Before enabling real mode: configure credentials in the actual server environment, choose the permitted feature subset (the supplied key currently cannot read management data), validate normalized models and identifiers, implement the server transport, then test real text streaming/cancellation/errors and authorized summary/log mapping. Keep feature-specific unavailable/denied states visible. Plan 10 can review the existing application without assuming those remaining live capabilities exist.
