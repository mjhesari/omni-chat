# Chat system

## Conversations and messages

`ChatProvider` owns a flat array of conversations and one active ID. Each conversation contains title/timestamps, pin/archive flags, messages, target ID, generation parameters, draft text and attachment metadata. User and assistant messages have local IDs, timestamps, content and `complete | streaming | stopped | error` state. Assistant records may identify the target and source (`mock | gateway`). There is no persisted system-message record; the system prompt is a conversation parameter.

A new conversation uses saved generation defaults and an available default target. The constructor begins with a local placeholder title; first send derives a title from the first 38 characters unless manually renamed. Subsequent title editing is limited to 80 characters. History search, pin/unpin, archive/restore and delete operate locally. Deleting/archiving ensures a nonarchived active replacement exists.

Sources: [domain types](../../lib/types/chat.ts), [constructor](../../lib/conversation.ts), [state/actions](../../features/chat/chat-provider.tsx), [history UI](../../features/conversations/conversations-page.tsx).

## Generation lifecycle

1. Send trims the draft, adds a complete user message, clears draft/attachments and inserts an empty streaming assistant record.
2. A ref allows one generation at a time per mounted provider. Each text chunk appends to that assistant's content.
3. Clean protocol completion marks it complete, including an empty response; errors retain partial content and set a safe error state.
4. Stop aborts transport and marks the assistant stopped. Switching active conversations stops the current request. Provider unmount also aborts; ordinary route navigation within the shared workspace can leave generation running.
5. Retry/regenerate replaces only the latest assistant turn. Editing a user message regenerates from that point and replaces subsequent turns. There is no persistent branch graph or alternative-answer history.

There is no automatic generation replay on reload and no background resumable run. Separate browser tabs have independent in-memory generation locks.

Sources: [chat provider](../../features/chat/chat-provider.tsx), [message actions](../../features/chat/message-list.tsx), [browser transport](../../lib/adapters/gateway-chat.ts).

## Sessions

There is no login session, server-side chat session, session table or session API. “Session” fallback messages in the UI mean current in-memory browser state when persistence fails. Conversation IDs are client-generated identifiers, not gateway conversation sessions. Each live request sends its own selected history; the backend does not store that conversation.

## Context management

The browser sends nonempty user text plus complete assistant text from the current history. Stopped/error assistant output stays visible but is omitted from future gateway context. The system prompt, temperature and token output ceiling are copied from the conversation's parameters. Defaults are temperature `0.7`, max tokens `2048`, empty system prompt; validation allows temperature `0–2`, integer max tokens `64–8192` and system prompt up to 4,000 characters.

The server independently validates/rebuilds the payload and requires a user message last. It enforces limits rather than truncating history. There is no token estimator, automatic summarization, sliding window, semantic memory, RAG, project context or repository attachment. A model's advertised context window is display data and does not drive prompt sizing.

Sources: [generation defaults](../../lib/generation.ts), [transport projection](../../lib/adapters/gateway-chat.ts), [chatBody](../../lib/server/omniroute.ts).

## Persistence and recovery

| Store | Contents |
| --- | --- |
| `omnidesk.workspace.v1` | Mock conversations, active ID and prompts |
| `omnidesk.gateway-workspace.v1` | Live conversations, active ID and prompts |
| `omnidesk.preferences.v1` | Workspace UI and generation defaults |
| `omnidesk.model-favorites.v1` | Favorite model IDs, shared across modes |
| `omnidesk.combo-prototypes.v1` | Local Mock combo overrides |

Workspace hydration waits for preferences/catalog initialization. Saves debounce by 300 ms and also run on `pagehide`. Persisted streaming messages are converted to stopped on load. An invalid read preserves the existing raw store, blocks writes and uses temporary in-memory state; failed writes show a retryable notice. No export/import, cloud synchronization, multi-tab reconciliation or server backup is implemented.

Live storage is isolated from Mock storage, **not from individual gateway destinations or keys**. Changing the configured real gateway reloads the same live browser namespace. Old live history can therefore be sent to a newly configured gateway if the operator chooses to continue it; this is a privacy/design limitation requiring explicit treatment before multi-workspace use.

Snapshot readers enforce version/field/count bounds; workspace writers serialize the supplied snapshot without equivalent full validation. Storage permits up to 2,000 messages per conversation while generation accepts at most 200 input messages, so a stored conversation can outgrow send limits. See [database](database.md) for schema details.

Sources: [storage hook](../../features/chat/use-workspace-storage.ts), [snapshot reader/writer](../../lib/adapters/local-workspace.ts), [preferences adapter](../../lib/adapters/local-preferences.ts), [favorites adapter](../../lib/adapters/local-model-favorites.ts).

## Prompts, attachments and rendering

Prompt templates are browser-local records with title, description, content and a writing/coding/planning/general category. Both modes seed sample prompts. Using a prompt creates a new unsent conversation draft; it does not invoke an agent or send automatically.

Attachments exist only as Mock metadata (`id`, name, size), capped by the composer at three files and 10 MiB each. Contents are never read/uploaded; real mode disables adding them. Message rendering supports GFM and highlighted code with copy, skips raw HTML and opens links with `noopener noreferrer`. Code is rendered, never executed.

Sources: [prompt UI](../../features/prompts/prompts-page.tsx), [composer](../../features/chat/composer.tsx), [message renderer](../../features/chat/message-content.tsx).
