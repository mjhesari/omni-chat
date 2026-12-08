---
name: create-feature
description: Create or reshape an API-backed page, component, or feature (shop profile, campaign, create-shop, and similar). Use when the user asks to add a page, screen, component, or feature that calls Hami or Shop APIs. Prefer create-ui when the work is UI-only with typed mocks and no live catalogs.
---

# Create feature

Read `.agents/rules/create-feature.md` before anything else and follow every rule in it for the whole task. Those rules win over shortcuts.

**UI-only / mocks, no live API?** Use [create-ui](../create-ui/SKILL.md) instead. If a screen already exists from `create-ui`, wire catalogs and prefetch here — keep the presentational components and swap the mock module / props for catalog hooks.

## Order

Do not skip ahead. Do not write UI or catalog code in step 1.

1. **Rules.** Read `.agents/rules/create-feature.md` and apply it from the first question through the last file.
2. **Contract.** Read and follow [resolve-openapi-types](../resolve-openapi-types/SKILL.md). Ask which app and which endpoints or `operationId`s, resolve the generated types, and report that contract. Then stop and wait until the user confirms the list.
3. **Existing UI?** If the vertical already has a `create-ui` seam (`_mock/`, props-fed views), skip rebuilding UI — implement catalogs and replace mocks only.
4. **Implementation.** Read and follow [implement-api-feature](../implement-api-feature/SKILL.md), including its [examples](../implement-api-feature/examples.md).
5. **UI and queries.** Also follow these skills while building. Their files are `.agents/skills/<name>/SKILL.md`:
   - `vercel-react-best-practices`
   - `frontend-design`
   - `shadcn`
   - `vercel-composition-patterns`
   - `tanstack-query`

Code structure uses the codebase-memory skill on project `ivee` (`search_graph`, `trace_path`, `get_code_snippet`, then `check_index_coverage` on every cited path). `docs/` and `guides/` are not in the graph — read those files from disk.

If a rule, the spec, or a doc leaves a decision open, ask. Do not fill the gap.
