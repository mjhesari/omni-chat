# ADR-001 — independent Node.js/TypeScript Local Agent

**Status:** Proposed; awaiting approval.

## Context

Current chat is request/browser-lifetime state; no engine/process executor exists. Web and IDE must share tasks while preserving the root Next app. [Current audit](../current-audit.md).

## Decision

Add one standalone per-user runtime CLI/process composed from a portable engine, gateway client, workspace tools, policy and durable store. Use Node's HTTP/SSE primitives for a small fixed API. The engine uses injected ports with no Next/browser/editor imports. One runtime process and one active task avoid Phase 1 agent concurrency. Runtime lifetime is independent of Next or any IDE window.

## Alternatives

- Engine in Next handlers: minimal files, but tasks die with requests/restarts and cannot serve IDE independently.
- Separate engine in each UI: easy integration, but divergent policy/state and competing writes; rejected.
- Native/Rust runtime: stronger access to OS primitives, but a complete rewrite is unnecessary. A narrow validated OS path helper is allowed if required by security gates.
- Nest/Express backend: adds framework/lifecycle duplication with no demonstrated need.

## Consequences and validation

Need independent builds, discovery/process locking, runtime lifecycle and SQLite compatibility testing. Existing general chat stays separate. Ship a minimal paired read-only task before adding executor abstractions. Prove the same runtime task is observable from both clients and IDE works with Next stopped. Platform gates can disable unsupported effects; Node by itself is not a sandbox.
