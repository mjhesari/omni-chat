# Project structure

Source folders are at repository root; there is no `src/` directory. `@/*` resolves to the root in [tsconfig.json](../../tsconfig.json).

```text
app/
  layout.tsx, globals.css, page.tsx, not-found.tsx
  (workspace)/
    layout.tsx
    chat/                  Conversation view
    chats/                 Conversation management
    prompts/               Prompt library
    gateway/               Overview; models, providers and combos
    analytics/, logs/      Usage reports
    settings/              General; appearance, capabilities and connection
  api/
    chat/route.ts          Text generation SSE BFF
    chat/models/route.ts   Public invocation targets
    connection/route.ts    Private configuration read/save/probe
    management/[...segments]/route.ts
components/
  layout/                  Shell, sidebar, mobile navigation
  ui/                      Native-dialog wrapper, copy control, status badges
features/
  chat/                    Chat context, storage hooks, picker, composer, messages
  conversations/, prompts/ Browser-local record management
  management/              Live inventory, reports, connection UI and reviewed writes
  catalog/, combos/        Original Mock cards, local combo editor and previews
  gateway/                 Legacy Mock overview/check state and components
  observability/           Mock analytics/logs
  settings/                Shared browser preference state and forms
  workspace/               Shared collection styles
lib/
  adapters/                Browser HTTP adapters and local-storage boundaries
    mock/                  Explicit fixtures and simulated behavior
  server/                  Credentials, guards, upstream transport and mutations
  integration/             SSE parser, data mappings, historical contract evidence
  types/                   Internal TypeScript domain contracts
  i18n/                    Language context and English dictionary
  conversation.ts          Empty-conversation constructor
  generation.ts            Generation defaults and validation
scripts/                   Deterministic contract/adapter checks and TS loader
tests/                    Browser suites and synthetic HTTP gateways
docs/                     Existing phase guides and this audit package
```


## Major module responsibilities

| Module | Role |
| --- | --- |
| [features/chat/chat-provider.tsx](../../features/chat/chat-provider.tsx) | Chat state and actions; single generation lock; prompt/conversation CRUD; target/default selection |
| [features/chat/use-workspace-storage.ts](../../features/chat/use-workspace-storage.ts) | Mode-specific browser store hydration, delayed saves and failure notices |
| [lib/adapters/local-workspace.ts](../../lib/adapters/local-workspace.ts) | Version-1 snapshot validation and interrupted-stream recovery |
| [lib/adapters/index.ts](../../lib/adapters/index.ts) | Chat mode selection and original Mock service composition; not the composition root for newer management/connection clients |
| [lib/adapters/prototype.ts](../../lib/adapters/prototype.ts) | Sample conversation/prompt/combos and educational routing port |
| [lib/server/omniroute.ts](../../lib/server/omniroute.ts) | Mode checks, local guard, bounded reads, chat body, exact target check, safe errors |
| [lib/integration/chat-protocol.ts](../../lib/integration/chat-protocol.ts) | Target normalization, SSE framing and supported text-delta extraction |
| [lib/server/connection-settings.ts](../../lib/server/connection-settings.ts) | Environment bootstrap, private connection store, validation and safe projection |
| [lib/server/management.ts](../../lib/server/management.ts) | Inventory pagination, reports, log/payload/trace reads |
| [lib/server/management-actions.ts](../../lib/server/management-actions.ts) | Narrow writes, confirmation checks and preflight conflict detection |
| [lib/integration/management-mapping.ts](../../lib/integration/management-mapping.ts) | Gateway-to-UI field projection; unknown versus zero preservation |
| [features/management/management-editor.tsx](../../features/management/management-editor.tsx) | Review step, typed-delete confirmation and pending/ambiguous-failure UI |
| [lib/i18n/index.tsx](../../lib/i18n/index.tsx) | Translation lookup, language cookie and locale helpers |

## Supporting files

- [package.json](../../package.json): dependency versions and scripts; [package-lock.json](../../package-lock.json): dependency lock.
- [next.config.ts](../../next.config.ts): strict mode, disabled framework header, private-state tracing exclusions.
- [playwright.config.ts](../../playwright.config.ts), [gateway](../../playwright.gateway.config.ts), [management](../../playwright.management.config.ts), [settings](../../playwright.settings.config.ts): separate synthetic/local test setups.
- [AGENTS.md](../../AGENTS.md) and `.agents/skills/`: development-agent instructions only. They are not invoked by the shipped application.
- `.omnidesk/connection.json`: ignored runtime file; its contents were not read for this extraction. Environment files, build output, browser reports and dependency internals are not source architecture artifacts.

No database schema/migration directory, native desktop project, IPC bridge, terminal service or application process runner was found in the inspected runtime files and package manifest.
