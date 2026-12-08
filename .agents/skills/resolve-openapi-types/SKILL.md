---
name: resolve-openapi-types
description: Resolve Hami or Shop OpenAPI operationIds to generated request types, response types, and TanStack factories before building a page or feature. Use when creating or changing a page, component, or feature that calls the API (shop profile, campaign, create-shop, and similar), or when the user names endpoints or operationIds.
---

# Resolve OpenAPI types

Do this before any UI or catalog code. Do not invent fields, query params, or response shapes.

## 1. Ask, then stop

Ask which app the screen belongs to and which endpoints or `operationId`s it calls. Wait for the answer. Do not pick an API set from the screen name.

One screen uses one client unless the user lists operations from both.

| App | Spec (source of truth) | Types + SDK | Factories |
| --- | --- | --- | --- |
| Hami | `libs/api-client/openapi.json` | `@negah/api-client` | `@negah/api-client/react` |
| Shop | `libs/api-client-shop/openapi-shop.json` | `@negah/api-client-shop` | `@negah/api-client-shop/react` |

Generated output is `src/generated/` inside that package. Never hand-edit it.

## 2. Read the contract docs

Read these before grepping symbols:

- `guides/api-stack/en/00-start-here.md`
- `guides/api-stack/en/02-openapi-to-factory.md`

The guide's `NgoController_getNgos` example is the naming algorithm, not the current id list. Current Hami ids are often short (`getMe`). Current Shop ids are often PascalCase (`IdentityAuthProfile`). Trust the spec file.

Symbol suffixes, file map, and grep commands: [reference.md](reference.md).

## 3. Resolve every operation

For each id the user gave:

1. Find `"operationId"` in that app's spec, next to its path and method.
2. If it is missing, stop. Say so. Do not stub a client.
3. Derive the symbols (first letter only):

| operationId | Factory prefix | Type prefix |
| --- | --- | --- |
| `getMe` | `getMe` | `GetMe` |
| `IdentityAuthProfile` | `identityAuthProfile` | `IdentityAuthProfile` |

GET → `…Options` (and `…InfiniteOptions` only when the page is an infinite list). POST, PUT, PATCH, DELETE → `…Mutation`.

4. Open `types.gen.ts` and read `…Data`, `…Response`, and `…Error`. `…Data` is the only legal argument: `query`, `path`, `headers`, `body`.
5. Open the response schema named inside `…Response` for the inner DTO (`MyProfileDto`, `CatalogSelectOptionsList`, and so on).
6. Grep `src/generated/@tanstack/react-query.gen.ts` and confirm the factory exists. Zero hits means the client is stale. Regen only when the spec already contains the operation: `pnpm gen-hami-api` or `pnpm gen-shop-api` from the repo root. Do not invent the symbol while waiting.

## 4. Report the contract before coding

For each operation, state path, method, `…Data` fields you will send, and the DTO fields the UI will read. If the screen needs a field that is not on that DTO, ask. Do not add it.

Code search for an existing catalog wrapper goes through codebase-memory (`search_graph` / `search_code` on project `ivee`, then `check_index_coverage` on every cited path). The graph does not index `docs/` or `guides/`. If coverage is partial, stale, or metadata changed, read the source file.
