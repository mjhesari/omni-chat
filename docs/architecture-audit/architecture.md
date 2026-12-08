# Application architecture

## Components and runtime

OmniDesk is one Next.js application, not separate frontend and backend deployments. Server route components select live or Mock feature pages; interactive UI and state live in React client components. Node.js route handlers mediate live gateway requests. There is no application worker service, scheduler, job queue or desktop host in the inspected runtime.

```mermaid
flowchart LR
    Browser[Browser: React UI and contexts]
    Local[Browser localStorage]
    BFF[Next.js Node route handlers]
    Config[Private connection JSON]
    Gateway[External OmniRoute service]
    Browser <--> Local
    Browser -->|same-origin requests| BFF
    BFF -->|read or save settings| Config
    BFF -->|Bearer-authenticated HTTP and SSE| Gateway
    Gateway -->|projected JSON or text stream| BFF
    BFF --> Browser
```

The diagram describes the live path. Explicit Mock adapters generate fixture data locally instead of invoking OmniRoute.

## Frontend/backend boundaries

| Boundary | Responsibility | Source |
| --- | --- | --- |
| Server root layout | Read non-secret language cookie; initialize HTML language/direction and i18n provider | [app/layout.tsx](../../app/layout.tsx) |
| Server workspace layout | Force request-time rendering; read connection revision/modes; mount preferences, legacy gateway, chat and shell providers | [workspace layout](../../app/(workspace)/layout.tsx) |
| Route components | Choose management pages or Mock catalog/report implementations | [models route](../../app/(workspace)/gateway/models/page.tsx), [analytics route](../../app/(workspace)/analytics/page.tsx) |
| Client feature modules | UI, controlled forms, request lifecycle and browser persistence via adapters | [features](../../features), [chat provider](../../features/chat/chat-provider.tsx) |
| Browser adapters | Same-origin BFF transport or local storage; no upstream credential configuration | [gateway-chat.ts](../../lib/adapters/gateway-chat.ts), [management.ts](../../lib/adapters/management.ts), [connection.ts](../../lib/adapters/connection.ts) |
| Server modules | Authorization, request validation, private configuration, upstream fetch and response projection | [lib/server](../../lib/server) |
| Integration/types | SSE normalization, gateway mappings and application domain interfaces | [chat-protocol.ts](../../lib/integration/chat-protocol.ts), [management-mapping.ts](../../lib/integration/management-mapping.ts), [types](../../lib/types) |

`server-only` imports protect server transport/configuration modules from ordinary client imports. The adapter check guards direct networking and direct Mock implementation imports in `features/` and `components/`; it is a static convention check, not a sandbox. There is no TanStack Query, Redux, generated API SDK or ORM dependency in the package manifest.

## State and lifecycle

- `ChatProvider` owns conversations, prompts, target selection and one in-flight generation per mounted provider. Its refs and effects implement cancellation; no durable server-side generation session exists.
- `PreferencesProvider` loads browser preferences and applies language, text size and motion. `I18nProvider` uses a dictionary with source-string fallback.
- `GatewayProvider` remains a separate legacy Mock settings/check state. It does not configure real upstream traffic.
- Live catalog/report hooks fetch on mount or explicit refresh. Catalog reads have no shared server cache; each page can fetch the combined inventory independently.
- Saving connection settings triggers `router.refresh()`. The connection revision keys `ChatProvider`, so a refreshed layout remounts chat state and reloads the appropriate browser store. Other tabs are not explicitly invalidated.

Sources: [chat provider](../../features/chat/chat-provider.tsx), [preferences provider](../../features/settings/preferences-provider.tsx), [legacy gateway provider](../../features/gateway/gateway-provider.tsx), [catalog hook](../../features/management/use-management-catalog.ts), [connection UI](../../features/management/live-connection.tsx).

## Data flows

**Chat:** draft → local user/assistant records → browser adapter strips local fields and unsuccessful assistant history → `POST /api/chat` → local authorization and bounded JSON validation → fresh `/v1/models` membership check → `/v1/chat/completions` → normalized SSE text/done/error frames → message updates → debounced localStorage snapshot.

**Management read:** feature → management adapter → fixed BFF route → server-owned upstream paths → field allowlist mapping → UI. Analytics aggregates are independent of log pages; provider credentials are not returned in inventory.

**Management write:** controlled form → review/confirmation → narrow action endpoint → upstream snapshot comparison and allowlisted mutation → catalog/target refresh. Review state is UI state; the endpoint independently validates bodies and confirmation strings.

**Connection:** password form → same-origin POST → revision and URL/key checks → private atomic JSON replacement → safe projection. A test POST probes the draft destination without persisting it.

## Deployment implications

Dynamic layouts, Node filesystem access and streaming route handlers require a Node-capable server with writable private storage; this is not a static-export architecture. Settings are shared by the server process/deployment, while chats are scoped to browser origin. Server replicas would need coordinated configuration and concurrency policy. No repository-managed database, authentication service, container manifest or desktop packaging is present in the inspected application scopes.

Sources: [Next config](../../next.config.ts), [connection store](../../lib/server/connection-settings.ts), [chat route](../../app/api/chat/route.ts), [management route](../../app/api/management/%5B...segments%5D/route.ts).
