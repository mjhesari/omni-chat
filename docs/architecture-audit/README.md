# OmniDesk architecture audit

For the consolidated implementation through M7, see [the current Persian implementation guide](../current-implementation.fa.md). This extraction remains the historical baseline described below.

**Historical extraction before Local Agent M1.** This package preserves the reviewed baseline. Subsequent runtime/pairing/SQLite/project features are documented in the [M1 implementation report](../phase-1-architecture/m1-report.md) and [current Local Agent runbook](../local-agent.md); baseline statements about their absence are not current status.

M2's portable model engine, shared profile and real synthetic verification are recorded in the [M2 report](../phase-1-architecture/m2-report.md). M3 source implementation and pending editor validation are tracked in the [M3 report](../phase-1-architecture/m3-report.md). M4 reviewed single-file changes and their verification limits are tracked in the [M4 report](../phase-1-architecture/m4-report.md). M5 isolated execution is recorded separately in the [M5 report](../phase-1-architecture/m5-report.md). M6 bounded recovery is recorded in the [M6 report](../phase-1-architecture/m6-report.md). The documents in this extraction remain historical rather than silently mixing milestone states.

**Scope:** repository working tree inspected on 2026-12-08, based on Git HEAD `6db2887` plus existing uncommitted implementation changes. This describes the working tree, not just that commit. No application code was changed for this extraction.

OmniDesk is a personal web workspace for text conversations and selected OmniRoute management operations. It uses Next.js App Router with root-level source directories, React client components, a Node.js backend-for-frontend (BFF), browser-local workspace storage and one private server configuration file. OmniRoute is a separate service; its internal implementation and database are outside this audit.

## Package contents

| Document | Review focus |
| --- | --- |
| [Architecture](architecture.md) | Components, runtime boundaries and data flows |
| [Project structure](project-structure.md) | Directory and module responsibilities |
| [AI integration](ai-integration.md) | Gateway selection, request construction, streaming and tools |
| [Chat system](chat-system.md) | Conversation lifecycle, context and persistence |
| [Database](database.md) | Actual storage schemas; absence of application database/migrations |
| [API reference](api-reference.md) | All implemented BFF endpoints and contracts |
| [Desktop runtime](desktop-runtime.md) | Browser/Node capabilities and missing desktop bridge |
| [Security](security.md) | Local authorization, secrets and trust boundaries |
| [Implementation status](implementation-status.md) | Implemented, partial and missing features; technical debt |
| [Coding-agent readiness](coding-agent-readiness.md) | Reusable parts, blockers and proposed incremental roadmap |

## Current features

- Text chat with streamed responses, stop, latest-response regeneration/retry, edit-and-resend, Markdown and highlighted code copying.
- Browser-local conversation history, drafts, rename/pin/archive/delete and prompt templates.
- Public model/combo selection with exact gateway invocation IDs; model favorites and comparison.
- Live provider connections, models and combos; reviewed combo create/update/delete, model alias changes and existing connection settings changes.
- Aggregate analytics, paginated log windows, explicit redacted text-payload reveal and recorded combo-trace lookup.
- In-app connection configuration, separate optional management credentials and independent access probes.
- Persian RTL and English LTR, responsive navigation, native dialogs, text sizing and reduced-motion preferences. Translation has remaining gaps described in [status](implementation-status.md).
- Explicit Mock catalog/chat/report modes and local combo prototypes. These do not constitute an agent runtime or real file support.

Sources: [package manifest](../../package.json), [chat provider](../../features/chat/chat-provider.tsx), [live catalog](../../features/management/live-catalog-page.tsx), [live reports](../../features/management/live-observability.tsx), [connection form](../../features/management/live-connection.tsx).

## Setup

1. Install Node.js compatible with the installed Next.js package (`>=20.9.0`, from `node_modules/next/package.json`; no stronger project engine declaration in `package.json`). Install dependencies with `npm ci`.
2. Run `npm run dev -- --hostname 127.0.0.1 --port 3000`. The default route redirects to `/chat`.
3. Open `/settings/connection` at the local app origin. Enter the operator's gateway address and chat key; optionally enable management and supply a separate key with appropriate upstream permissions. Test, then save. Do not put keys in URLs.
4. For production execution, run `npm run build`, then `npm run start -- --hostname 127.0.0.1 --port 3000`.

No environment file is required for normal in-app configuration. Existing environment configuration is a bootstrap fallback; a saved private connection takes precedence. If an existing deployment pins `OMNIDESK_APP_ORIGIN`, its hostname/port must match the app. The private configuration directory must be writable and persistent. Deployment remains local/personal; public hosting requires additional authentication.

The settings page can explicitly select Mock mode. That setting is saved server-side and affects subsequent route selection. Changing mode retains separate real/Mock browser workspace stores.

Sources: [connection store](../../lib/server/connection-settings.ts), [local guard](../../lib/server/omniroute.ts), [scripts](../../package.json), [home redirect](../../app/page.tsx).

## Evidence and verification

Source files, types, route handlers, package dependencies and test definitions were inspected directly. Codebase-memory reported this project unindexed; graph coverage was unavailable, so no graph-derived completeness claims are made. Application/runtime scopes were searched for database, desktop, IPC, process execution and tool integration. Editor skills under `.agents/` are development instructions, not shipped agent features.

Fresh extraction checks passed: `npm run check:adapters`, `npm run check:gateway`, `npm run check:management`, `npm run check:settings`. These are deterministic contract checks using mocks/intercepted transport or temporary configuration. This audit did not rerun build, browser suites or live gateway requests and makes no new live availability claim. Browser suite definitions are in [tests](../../tests) and [Playwright configuration](../../playwright.config.ts).

No environment contents, saved connection contents, actual gateway addresses or credential values are included. Source references point into the repository. Recommendations are explicitly proposals, not implemented commitments. Older documents and comments can describe superseded phases; this package gives precedence to executable code.
