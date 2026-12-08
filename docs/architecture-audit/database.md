# Database and persistence

## Database status

**No application database is implemented.** The inspected package manifest has no database driver or ORM; application code uses browser `localStorage` and a private Node filesystem JSON file. No SQL tables, foreign keys, database schema files or migration runner were found in `app/`, `lib/`, `features/`, `scripts/` or root project configuration. OmniRoute may persist its own inventory/logs, but its storage technology and tables cannot be established from this repository and are not OmniDesk tables.

Evidence: [dependencies](../../package.json), [local workspace adapter](../../lib/adapters/local-workspace.ts), [server configuration store](../../lib/server/connection-settings.ts), [external management transport](../../lib/server/management.ts).

## Logical browser schema

The following are serialized objects, not relational tables:

```ts
WorkspaceSnapshot = {
  version: 1;
  conversations: Conversation[];
  activeId: string;   // references a nonarchived conversation
  prompts: PromptTemplate[];
}
Conversation = {
  id: string; title: string; createdAt: string; updatedAt: string;
  pinned: boolean; archived: boolean; titleEdited?: boolean; sample?: boolean;
  messages: ChatMessage[]; targetId: string;
  parameters: { temperature: number; maxTokens: number; systemPrompt: string };
  draft: string; attachments: Attachment[];
}
ChatMessage = {
  id: string; role: "user" | "assistant"; content: string; createdAt: string;
  status: "complete" | "streaming" | "stopped" | "error";
  targetId?: string; source?: "mock" | "gateway";
  attachments?: Attachment[]; error?: string;
}
Attachment = { id: string; name: string; size: number }
PromptTemplate = {
  id: string; title: string; description: string; content: string;
  category: "writing" | "coding" | "planning" | "general";
  updatedAt: string; sample?: boolean;
}
```

One conversation embeds many messages; attachments are embedded metadata. `targetId` references a current runtime catalog only by string, without foreign-key enforcement. Prompts are independent records. Active ID must match an existing nonarchived conversation on read. Message/conversation IDs are checked for uniqueness within their containing arrays.

Sources: [snapshot schema/validator](../../lib/adapters/local-workspace.ts), [chat types](../../lib/types/chat.ts), [prompt type](../../lib/types/prompt.ts).

| Storage key | Envelope and validation |
| --- | --- |
| `omnidesk.workspace.v1` / `omnidesk.gateway-workspace.v1` | `WorkspaceSnapshot`; raw string ≤5 Mi characters; 1–1,000 conversations; ≤2,000 messages/conversation; ≤1,000 prompts; valid timestamps and active ID |
| `omnidesk.preferences.v1` | `{version:1, ...Preferences}`; whitelisted workspace name, `fa/en`, dark theme, target/generation defaults, text size, reduced motion, capability/Mock attachment visibility; raw string ≤40,000 characters |
| `omnidesk.model-favorites.v1` | `{version:1, modelIds:string[]}`; unique IDs, ≤500; raw string ≤100,000 characters |
| `omnidesk.combo-prototypes.v1` | `{version:1, overrides:ComboRecord[]}`; ≤100 local overrides; raw string ≤1,000,000 characters; prototype editor supports 1–6 distinct Mock members |
| `omnidesk.gateway-settings.v1` | Legacy Mock `{version:1, safeDisplayName, baseUrl}`; whitelisted non-secret values; does not drive live gateway transport |

These limits are implemented string-length/count checks, not guaranteed browser quota. Storage is scoped by browser origin/profile and is not encrypted by OmniDesk. Different origins/ports have different stores. The language cookie `omnidesk-language` contains only `fa/en` and is not an authentication session.

Sources: [preferences](../../lib/adapters/local-preferences.ts), [favorites](../../lib/adapters/local-model-favorites.ts), [combo prototypes](../../lib/adapters/local-combos.ts), [legacy gateway store](../../lib/adapters/local-gateway.ts), [i18n](../../lib/i18n/index.tsx).

## Server configuration schema

The default private file path is `.omnidesk/connection.json`; `OMNIDESK_CONFIG_FILE` can override the path. Schema definition, without runtime values:

```ts
StoredConnection = {
  version: 1; revision: string; name: string; baseUrl: string;
  apiKey: string; managementKey: string;
  chatMode: "mock" | "gateway";
  managementMode: "mock" | "gateway";
}
```

Writes create a temporary file with `0600` permissions, atomically rename it, then enforce `0600`; a newly created parent directory requests `0700`. Values are plaintext, not encrypted. A fresh revision is generated per save. `source` is computed on read (`app/environment/empty`), not stored. Public API responses omit credential values and return presence flags. The file is Git-ignored and excluded from Next file tracing.

Revision comparison precedes a synchronous save, but no explicit interprocess lock, database transaction or multi-replica compare-and-set exists. Malformed saved configuration fails closed instead of silently falling back; the workspace layout also reads it, so corruption may prevent access to the in-app repair form.

Sources: [connection store](../../lib/server/connection-settings.ts), [workspace layout](../../app/(workspace)/layout.tsx), [Next config](../../next.config.ts), [.gitignore](../../.gitignore).

## Migrations and durability

All current envelopes use version 1. There is no generalized version migration chain or relational migration history. Existing special recovery behavior converts streaming messages to stopped and permits migration of a missing unchanged Mock default target to automatic selection when saving preferences. Unsupported/invalid browser records are preserved with temporary fallback rather than migrated or deleted.

No server conversation backup, sync, transactional multi-record persistence, retention job or cross-tab merge is implemented. Any future database introduction needs an explicit import/migration policy for these browser snapshots and a separate policy for the private credential file.

Sources: [workspace hydration](../../features/chat/use-workspace-storage.ts), [preferences save](../../features/settings/preferences-provider.tsx).
