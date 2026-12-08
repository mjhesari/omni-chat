# Desktop runtime

## Verified status

**There is no desktop runtime in the application.** OmniDesk is a Next.js web app accessed through a browser. No Electron/Tauri dependency, native host project, preload script, IPC channel, bridge API, desktop packaging/update script or native application manifest was found in the inspected runtime/configuration scopes. Its name and use inside an IDE do not imply a desktop execution layer.

Evidence: [package scripts/dependencies](../../package.json), [app routes](../../app), [Next config](../../next.config.ts), [server modules](../../lib/server).

## Existing filesystem access

| Location | Actual access |
| --- | --- |
| Node server | Reads/writes the private connection JSON using `node:fs`; creates directory/temp file, renames and applies file permissions |
| Browser composer | Reads user-selected file name/size only for Mock attachment metadata; no file content read, upload or arbitrary disk access |
| Browser persistence | Origin-scoped localStorage, language cookie and clipboard copy controls |
| Development/check scripts | Read source, intercept transport and create temporary test configuration; these are developer processes, not callable product tools |

The configuration path is selected by a server environment variable or a fixed default, not supplied as a file path through the API. Configuring that file is not a general workspace filesystem capability.

Sources: [connection store](../../lib/server/connection-settings.ts), [composer](../../features/chat/composer.tsx), [copy button](../../components/ui/copy-button.tsx), [scripts](../../scripts).

## IPC and bridge architecture

The only live UI/server bridge is same-origin HTTP fetch to the Next BFF, with SSE over the chat response. There is no native IPC, local command socket, desktop event bus, MCP transport or browser-to-shell bridge. The BFF has a fixed route catalog and does not expose arbitrary local paths or command execution.

Sources: [chat adapter](../../lib/adapters/gateway-chat.ts), [management adapter](../../lib/adapters/management.ts), [connection adapter](../../lib/adapters/connection.ts), [route handlers](../../app/api).

## Terminal and execution capabilities

Terminal display, PTY allocation, command execution, process supervision, exit-code capture, execution sandboxing and command approvals are **missing**. No application imports of `child_process` or PTY libraries and no corresponding routes are present. Displaying highlighted model-generated code or copying it does not run it. npm development/build/check commands belong to the development workflow only.

A future coding agent needs an explicit choice between a separately secured local execution service and a desktop host. Neither is currently selected or implemented. See [coding-agent readiness](coding-agent-readiness.md); its roadmap is a proposal, not existing runtime behavior.
