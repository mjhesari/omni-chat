# ADR-003 — thin stable VS Code API adapter

**Status:** Proposed; awaiting approval.

## Decision

Implement one VS Code extension targeting local file workspaces, with a small bundled webview, typed message bridge, runtime transport client, selection/context adapter and read-only diff provider. Test the same VSIX in Cursor. Use stable APIs; no dependency on Copilot chat APIs, proposed APIs or Cursor-specific engine behavior.

All tasks/model/tool requests go through the shared runtime. The extension can select/register a root only after local user consent. Keep credentials in the extension host and approval gestures distinct from model content. Runtime applies approved changes; the extension never maintains an alternative file-write engine. Block effects over dirty affected buffers and enforce workspace trust/location checks.

## Alternatives

- Embed the existing Next site in an iframe: couples pairing/auth to server availability and weakens IDE context/control integration.
- Implement engine in extension host: breaks shared state and web independence.
- Native-only command UI: too limited for task activity/diffs; use native diff with webview task presentation.

## Consequences and validation

Small presentation duplication is preferable to prematurely extracting all chat UI. Need CSP/local-resource restrictions, message decoding, trust/dirty-buffer tests and editor version smoke tests. Remote SSH/WSL/devcontainer/virtual workspace support is not assumed: localhost may refer to another host. Cursor compatibility remains conditional until tested; JetBrains adapters are outside Phase 1 but can later use the same protocol.
