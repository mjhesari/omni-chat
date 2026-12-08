---
name: create-ui
description: Create or reshape a UI-only page, component, or feature with mock data typed from Hami or Shop generated API clients (no live catalogs). Use when the user asks for UI-first work, mock screens, presentational slices, or create-ui — not when wiring defineQuery/defineMutation or BFF. Prefer create-feature when the screen must call live APIs.
---

# Create UI

Read `.agents/rules/create-ui.md` before anything else and follow every rule in it for the whole task. Those rules win over shortcuts.

Like [create-feature](../create-feature/SKILL.md) but **stops at UI**. No catalog wiring, prefetch, or live mutations. Study screens: [examples.md](examples.md).

## Order

Do not skip ahead. Do not write components in step 1.

1. **Rules.** Read `.agents/rules/create-ui.md`.
2. **Contract.** Follow [resolve-openapi-types](../resolve-openapi-types/SKILL.md). Ask app + `operationId`s (or wired catalog entries). Resolve types. **Report the UI contract table below. Stop and wait for confirmation.**
3. **Shared UI short-circuit.** Identify controls needed → search `docs/en/04-file-index.md` / codebase-memory for those names in `libs/shared-ui` → read only matching files + relevant `docs/en/03-components.md` section. Full file-index only if nothing matches. New shadcn → `libs/shared-ui/ui/shadcn/` with project customizations.
4. **Closest example.** Open the matching row in [examples.md](examples.md) and match layout / seam / mock placement.
5. **UI implementation.** Vertical slice with typed mocks, i18n, RTL, states matrix, swap-ready props. Apply design/React skills per **Reading budget**.

## UI contract report (before coding)

After resolving types, paste this and wait:

```markdown
### UI contract
| operationId / catalog | DTO / type | UI region | Fields used |
| --- | --- | --- | --- |
| getMe / userQueries.me | MyProfileDto | header | displayName, avatarUrl |

### States
| State | Mock export | Notes |
| --- | --- | --- |
| happy | MOCK_… | required |
| empty | MOCK_…_EMPTY | if empty UI exists |
| error | MOCK_…_ERROR or flag | if error UI exists |

### Shared-ui to reuse
- TextField, Modal, … (from inventory)

### Open questions
- …
```

If a needed field is absent from the DTO, list it under Open questions — do not invent it.

## Mock types (non-negotiable)

| Do | Do not |
| --- | --- |
| `import type { XDto } from '@negah/api-client'` (or shop client / app alias) | Invent `MockFoo` mirroring the Figma tree |
| `export const MOCK_X: XDto = { … }` (or `satisfies XDto`) | Add fields the OpenAPI schema does not have |
| Mock the **inner** DTO / list body (what `selectEnvelopeData` returns) | Mock `{ ok, data }` envelopes unless the UI truly reads the envelope |
| Prefer types already used by `apps/<app>/lib/api/` | Duplicate DTO fields under a new “UI type” name |
| Thin mapper → view props (icons, formatted strings) from a DTO | Stuff display-only fields onto the DTO mock |
| Ask when the UI needs a missing field | Silence errors with `any` / optional junk |

Filled golden fixture + mapper: [golden-ledger.mock-data.ts](golden-ledger.mock-data.ts). More samples: [examples.md](examples.md).

## File layout

```
feature-route/
  page.tsx                 # RSC shell, metadata, passes mock → client
  _components/             # presentational + feature hooks
  _mock/
    feature.mock-data.ts   # typed fixtures only
```

Page (or a thin server wrapper) imports mocks and passes props. Presentational components accept data via props — they do not import catalogs.

## States matrix

Build the happy path. If the UI has empty or error presentations, add matching mocks and wire them (prop, query-param demo, or local flag) so both can be reviewed without live API failures.

## Reading budget

Do **not** read entire skill trees up front.

| Skill | Read |
| --- | --- |
| `frontend-design` | Design plan once only for net-new surfaces / explicit design brief. Otherwise match sibling routes and shared tokens — do not invent a new brand inside Hami/Shop. |
| `shadcn` | Critical Rules + `npx`/`pnpm dlx shadcn` docs only for components you add or compose |
| `vercel-react-best-practices` | Only rule files for patterns you touch (e.g. no waterfalls, barrel imports, derived state) |
| `vercel-composition-patterns` | When the UI is compound or growing boolean props |

## Out of scope

Do **not** run [implement-api-feature](../implement-api-feature/SKILL.md). No `defineQuery` / `defineMutation`, no `HydrationBoundary` / prefetch, no BFF, no OpenAPI regen unless asked.

## Handoff → create-feature

When live data is needed later, switch to `create-feature`. Keep presentational components. Replace the mock module / page props with catalog hooks + prefetch.

Checklist before finishing a `create-ui` task:

- [ ] No catalog / hey-api `/react` / BFF imports in the UI slice
- [ ] Mocks typed as generated DTOs (or confirmed app aliases of those DTOs)
- [ ] Data enters views via props (or one mock module the shell imports)
- [ ] Form defaults mapped from DTO shape; RHF not in Zustand
- [ ] i18n `fa` + `en`; RTL; metadata if Hami page
- [ ] Happy (+ empty/error if those UIs exist)
- [ ] Shared-ui reused; no duplicate primitives in the app

## Code lookup

codebase-memory on project `ivee` (`search_graph`, `trace_path`, `get_code_snippet`, `check_index_coverage` on cited paths). `docs/` and `guides/` from disk only.

If a rule, the spec, or a doc leaves a decision open, ask. Do not fill the gap.
