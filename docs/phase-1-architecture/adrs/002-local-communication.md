# ADR-002 — same-origin web BFF and authenticated native loopback

**Status:** Proposed; awaiting approval. **Input:** user confirmed co-located Web App/runtime.

## Decision

Browser talks only to Next's same-origin agent routes. BFF and extension host separately authenticate to one loopback runtime using scoped paired grants. Use JSON commands plus fetch-based replayable SSE, explicit cancel and controller leases. Runtime has no browser cookie/CORS API; private discovery includes no tokens.

Pair through a locally confirmed, short-lived one-use challenge binding client/origin, root and scopes. BFF stores runtime credentials server-side; browser has an HttpOnly local session. Extension host stores its credential through SecretStorage. [Pairing/expiry details](../communication.md).

## Alternatives

Direct browser HTTP/WebSocket avoids a BFF hop but creates browser-local-network/TLS/CORS/token exposure and discovery issues. Local IPC improves OS access control but needs platform-specific implementations. Per-client stdio subprocesses duplicate lifecycle/state. Outbound WSS relay is appropriate for a future hosted topology, but requires accounts/identity/relay custody absent today.

## Consequences and validation

No NAT/firewall inbound opening or browser-to-device permission dependency in the selected local design. This is not public hosting support. Native loopback still requires authentication; CORS and matching Origin are insufficient against local processes. Validate wrong-origin/Host, stolen/expired/reused challenges, cross-workspace access, session expiry, replay cursors and BFF restart. A hosted requirement reopens this ADR rather than exposing the local BFF on a public domain.
