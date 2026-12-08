# OmniDesk API reference

This lists implemented application BFF routes, not the full OmniRoute API. All handlers run in the Node.js runtime and return `Cache-Control: no-store` (chat streaming also uses `no-transform`). JSON schemas below use TypeScript notation: `?` means optional, arrays are explicit, and credential field names describe inputs without supplying values.

Sources: [chat handler](../../app/api/chat/route.ts), [targets handler](../../app/api/chat/models/route.ts), [connection handler](../../app/api/connection/route.ts), [management handler](../../app/api/management/%5B...segments%5D/route.ts).

## Access requirements

All implemented handlers call `authorizeLocal()`. There is **no user login or client API-key authentication**. Accepted app hosts are loopback (`localhost`, `127.0.0.1`, IPv6 loopback). If `OMNIDESK_APP_ORIGIN` is set, Host must match that pinned origin; otherwise the incoming Host determines the allowed local origin. A supplied Origin must match; writes require an exact Origin. `Sec-Fetch-Site`, when supplied, must be `same-origin` or `none`.

POST endpoints require `Content-Type: application/json`. Upstream requests attach server-managed Bearer credentials; browsers do not supply gateway Authorization headers. Chat requires gateway chat mode and a configured chat key. Management transport requires gateway management mode and a separate management key or chat-key fallback; actual permissions are checked by OmniRoute. Catalog also reads public targets, requiring usable inference configuration. Management review/confirmation fields are validation, not additional user authentication.

Source: [authorizeLocal/gatewayConfiguration](../../lib/server/omniroute.ts).

## Route inventory

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/chat/models` | Normalized public model/combo targets |
| POST | `/api/chat` | Text generation as normalized SSE |
| GET | `/api/connection` | Safe configuration projection |
| POST | `/api/connection` | Save and apply configuration |
| POST | `/api/connection?test=1` | Probe an unsaved configuration |
| GET | `/api/management/catalog` | Combined inventory |
| GET | `/api/management/analytics` | Aggregate usage |
| GET | `/api/management/logs` | Persisted log window |
| GET | `/api/management/logs/{id}/payload` | Explicit redacted text reveal |
| GET | `/api/management/trace/{id}` | Recorded combo decisions |
| POST | `/api/management/actions` | Reviewed, narrow management writes |

Other paths caught by the management handler produce `unsupported`; methods not exported by a route follow Next.js method handling. There is no conversation CRUD API, agent/tool/run API, database API, terminal route, generic URL proxy or filesystem route.

## Chat contracts

`GET /api/chat/models` returns `{targets: ChatTarget[]}`:

```ts
ChatTarget = {
  id: string; name: string; kind: "model" | "combo"; provider: string;
  status: "available"; description: string; capabilities: string[];
}
```

Current live projection does not return the optional favorite/strategy/member fields of the broader internal type. Favorites are merged client-side. Sources: [normalizer](../../lib/integration/chat-protocol.ts), [type](../../lib/types/chat.ts).

`POST /api/chat` accepts:

```ts
{
  model: string;                              // nonblank, ≤500 chars
  messages: {role:"user"|"assistant"; content:string}[];
  parameters: {temperature:number; maxTokens:number; systemPrompt:string};
}
```

Body ≤524,288 bytes; 1–200 messages; content ≤64,000 characters each, total ≤250,000; last nonempty retained message must be user. Temperature is `0–2`; maxTokens is integer `64–8192`; systemPrompt ≤4,000 characters. Unknown chat properties are not forwarded: the server reconstructs the supported upstream fields, rather than strictly rejecting every extra property. Model ID must appear in a fresh public target list.

Success content type: `text/event-stream; charset=utf-8`. Each SSE data event contains one of:

```ts
{type:"text"; text:string} | {type:"done"} | {type:"error"; code:AdapterErrorCode}
```

Early failures return JSON errors. Mid-stream errors use SSE after HTTP headers have been sent. Total generation deadline is 120 seconds; output text ≤64,000 characters. Sources: [chat handler](../../app/api/chat/route.ts), [validation](../../lib/server/omniroute.ts).

## Connection contracts

Read/save projection:

```ts
ConnectionView = {
  revision:string; name:string; baseUrl:string;
  hasApiKey:boolean; hasManagementKey:boolean;
  mode:"mock"|"gateway"; managementEnabled:boolean;
  source:"app"|"environment"|"empty";
}
```

Both POST variants accept the same draft (≤20,000 bytes), with unknown fields rejected:

```ts
{
  revision:string; name:string; baseUrl:string;
  apiKey:string; managementKey:string; clearManagementKey?:boolean;
  mode:"mock"|"gateway"; managementEnabled:boolean;
}
```

Name is nonblank ≤60 characters; URL ≤2,000; each key ≤4,000 with no CR/LF. URL must be HTTP(S), no userinfo/query/fragment, with root or `/v1` path; it is normalized to origin. A destination matching a pinned app origin is rejected. Revision must match the current configuration. Empty keys retain prior values only for the same destination; clearManagementKey removes that separate key. Gateway mode requires a chat key. Selecting Mock forces management Mock too. Saving returns `ConnectionView`.

Testing sends GETs to fixed upstream `/v1/models` and, when management is enabled, `/api/providers?limit=1&offset=0`. It does not save. Response:

```ts
{
  chat:{ok:boolean; status:number; invalid?:boolean};
  management:{ok:boolean; status:number; invalid?:boolean}|null;
}
```

Status `0` represents a probe exception/unreachable result, not an HTTP status. An unexpected success MIME/body can produce `ok:false`; malformed content type may include `invalid:true`. The probe uses a 10-second combined deadline and a 2 MiB response bound. Sources: [route](../../app/api/connection/route.ts), [store/validator](../../lib/server/connection-settings.ts), [browser types](../../lib/adapters/connection.ts).

## Management read contracts

All query names below are BFF names. Analytics and logs reject unknown or duplicate query keys. Optional properties below may be omitted in JSON; absent numeric values are not coerced to zero.

| Route | Input | Response |
| --- | --- | --- |
| `catalog` | No consumed query parameters | `ManagementCatalog` |
| `analytics` | `range=1d` (default), `7d`, `30d`, `custom`; optional `from`,`to` parseable dates. Custom requires from; to defaults to now. Start ≤end, duration ≤366 days. | `LiveAnalytics` |
| `logs` | `offset` integer `0–100000`, default 0; `limit=10/20/50`, default 20; optional `status=ok/error`, `model`, `provider`, `correlationId` (each ≤200 chars) | `LiveLogPage` |
| `logs/{id}/payload` | ID `[A-Za-z0-9_-]{1,200}` | `{recordId:string; prompt?:string; response?:string}` |
| `trace/{id}` | ID `combo-` plus 1–190 alphanumeric/hyphen characters | `LiveTrace` |

```ts
ManagementCatalog = {
  connections: {id:string; providerId:string; name?:string; active?:boolean;
    priority?:number; testStatus?:string; updatedAt?:string}[];
  models: {id:string; providerId:string; displayName?:string; alias?:string;
    contextWindow?:number; status:"available"|"unavailable"|"unknown";
    capabilities?:string[]; invocationId?:string}[];
  combos: {id:string; name:string; description?:string; strategy?:string;
    invocationId?:string; updatedAt?:string;
    steps:{kind:string; model?:string; comboName?:string;
      providerId?:string; weight?:number}[]}[];
  targets: ChatTarget[]; checkedAt:string;
}
LiveAnalytics = {
  from:string; to:string; coverage:"unknown";
  summary:{requests?:number; tokens?:number;
    averageLatencyMs?:number; successRatePercent?:number};
  daily:{date:string; requests?:number; tokens?:number}[];
  models:{model:string; requests?:number; tokens?:number}[];
  providers:{provider:string; requests?:number; tokens?:number}[];
}
LiveLogPage = {
  records:RequestRecord[]; offset:number; limit:number;
  hasMore?:boolean; coverage:"window";
}
LiveTrace = {
  id:string;
  steps:{model?:string; decision:string; reason?:string}[];
}
```

`RequestRecord` live projection contains `key`, timestamp, optional target `{id,name,kind}`, optional provider `{id,name}`, `success/error/unknown` status, optional latency, optional input/output/total tokens and safe string metadata maps. Although the shared type permits more fields, live list mapping does not populate request payload, inline trace, requestId or raw error bodies. The broader trace type permits provider, but the current live trace mapper does not populate it. Decisions map to `dispatched`, `skipped_before_dispatch`, `not_reached` or `unknown`.

Catalog reads providers/combos in 100-row pages with an upstream total, bounded to 10,000 rows; models come from `/api/models?withLimits=1`. Logs use one-row lookahead, excluding upstream active/recent rows; `hasMore` can be omitted when continuation is indeterminate. No log date filter or global total is supported. Payload reveal returns only selected textual messages/assistant responses, truncated/redacted; not headers or arbitrary artifacts.

Sources: [management service](../../lib/server/management.ts), [mappers](../../lib/integration/management-mapping.ts), [management types](../../lib/types/management.ts), [record types](../../lib/types/observability.ts).

## Management mutations

`POST /api/management/actions` accepts ≤65,536 bytes with a 20-second request deadline. Top-level allowlist: `kind`, `id`, `revision`, `expectedAlias`, `confirmation`, `value`. Nested field allowlists also apply. Successful response is `{ok:true,id:string}`.

| kind | Required action-specific data | Upstream operation |
| --- | --- | --- |
| `combo-create` | value with name, strategy and models; optional description; confirmation equals new trimmed name | `POST /api/combos` |
| `combo-update` | id, confirmation=current name, revision when upstream updatedAt exists; value contains supported changed fields | `PUT /api/combos/{id}` |
| `combo-delete` | id, confirmation=current name, revision when available | `DELETE /api/combos/{id}` |
| `provider-update` | id, confirmation=id, revision when available; nonempty value subset of name/isActive/priority | `PUT /api/providers/{id}` |
| `model-alias` | value `{model,alias}`, confirmation=model, expectedAlias matching current alias (omit if absent) | `PUT /api/models` |

Combo fields: name nonblank ≤100, matching `[a-zA-Z0-9_/.\-\[\] ]+`; description ≤2,000 (blank allowed); strategy only `priority` or `round-robin`; models 1–20 distinct nonblank IDs ≤300 characters, each currently available in management model inventory. The server maps strings to `{kind:"model",model,weight:1}` steps. On update, omitted strategy/models/config stay omitted from the write; explicit member replacement does not preserve prior advanced per-step fields.

Provider fields: name ≤200 (blank allowed), isActive boolean, priority integer `1–100000`. Alias model ID ≤300 and alias nonblank ≤100. Resource IDs use the same safe ID pattern as payload lookup. Updates fetch current upstream data and compare revision/alias before writing; this is not atomic compare-and-set. There is no automatic retry or idempotency key. The server's confirmation equality is not proof of a human review; the normal UI supplies that review.

Sources: [action validation](../../lib/server/management-actions.ts), [review editor](../../features/management/management-editor.tsx).

## Errors

JSON failures use `{error:{code:string}}`, without raw upstream bodies:

| Code | HTTP |
| --- | --- |
| `invalid_request` | 400 |
| `unauthorized` | 401 |
| `forbidden` | 403 |
| `not_recorded` | 404 |
| `conflict` | 409 |
| `rate_limited` | 429 |
| `not_configured` | 503 |
| `timeout` | 504 |
| Other safe failures (`unsupported`, `invalid_response`, `network`, `unavailable`) | 502 |

Unknown thrown exceptions become `unavailable`. Source: [safeError/errorResponse](../../lib/server/omniroute.ts), [fixed client messages](../../lib/adapters/errors.ts). The browser adapters use TypeScript casts for several successful management/configuration responses rather than complete runtime schema validation; server mapping remains the primary projection boundary.
