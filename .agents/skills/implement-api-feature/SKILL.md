---
name: implement-api-feature
description: Implement an API-backed Hami or Shop page or feature with domain catalogs, defineQuery/defineMutation, and the closest existing screen. Use when creating or changing a page, component, or feature that reads or writes the API (profile, campaign, create-shop, catalog, and similar) after operationIds are known.
---

# Implement an API feature

Run [resolve-openapi-types](../resolve-openapi-types/SKILL.md) first. Do not write the screen until every `operationId` is resolved and the user has confirmed that list.

## Read before editing

Docs are not in the code graph. Read the files:

- `guides/api-stack/en/00-start-here.md` and `02-openapi-to-factory.md` (already required by type resolution)
- The matching later chapter: query catalog `03`–`04`, mutation `05`, module boundaries `06`, cookbook `07`, app wiring `08`, checklist `11`
- `docs/en/10-api-client.md`
- `docs/en/14-api-domain-modules.md`
- `docs/en/16-adding-api-features.md` (pick one recipe: public list, auth read, auth mutation)
- `docs/en/17-multi-app-api-runtime.md`
- Hami transport, dual `baseUrl`, and hydration: `docs/en/11-hami-api-runtime.md`
- Cookie login/OTP: `docs/en/15-auth.md` — browser cookie flows use `authClient`, not hey-api auth mutations

If the docs and the generated `*Data` type disagree with what the screen should do, ask. Do not guess auth, empty states, or a field the DTO does not have.

Which existing screen to copy: [examples.md](examples.md).

## Decision, in order

1. **Read or write?** Read → `defineQuery` + `useQuery` / `prefetchQuery`. Write → `defineMutation` + `useMutation`.
2. **Public or authenticated?** Public RSC → `ensureApiClientConfigured()`. Authenticated RSC → `ensureApiClientConfiguredWithAuth()`.
3. **Catalog already exists?** Hami/Shop **entity** catalogs live in that app’s `lib/api/` (e.g. `apps/hami/lib/api/users.ts`, `apps/shop/lib/api/dashboard/`). Search there first and extend the file. Shared cross-app packages only: `libs/modules/{query,ngo,auth}` — new shared lib → `pnpm add-module <name>`, then register the package in both Dockerfiles. Do **not** recreate deleted `@negah/campaign`, `@negah/users`, `@negah/catalog`, etc.
4. **SSR and client share the data?** Same catalog function and same `lang` on prefetch and `useQuery`, then `HydrationBoundary`.

## Catalog shape

Bind once at the top of the catalog file. Hami passes `client` from `@negah/api-client`. Shop passes `client` from `@negah/api-client-shop`.

```ts
const { defineQuery, defineMutation } = createHeyApiQueryTools(hamiClient);
```

Do not import the deprecated package-level `defineQuery` / `defineMutation` from `@negah/query` in new catalogs.

```ts
export const userQueries = {
  me: (args?: UserMeArgs) =>
    defineQuery({
      ...getMeOptions(withUserLang({}, args?.lang ?? 'fa')),
      select: (envelope: ApiEnvelope<MyProfileDto>): MyProfileDto =>
        selectEnvelopeData(envelope),
    }),
};
```

- Name the entry by intent (`me`, `list`, `byId`), not by the generated operation id.
- `withUserLang(..., lang ?? 'fa')` when the API localizes errors.
- `selectEnvelopeData` so the component receives the DTO, not `{ ok, data }`.
- Narrow loose OpenAPI fields in the module (`toUserMe`, `toUpdateUserDto`), not in the page.
- After a mutation, `setQueryData` with the catalog entry's `queryKey`, or `invalidateByOpenApiTag` using the spec tag. Do not hand-build keys.

Pages and client components import the app catalog (`apps/<app>/lib/api/…`) or a shared `@negah/{auth,ngo,query}` package. They never import `@negah/api-client/react` or `@negah/api-client-shop/react`.

## Page shape

Authenticated read (same idea for public reads, with the public configure helper):

```tsx
await ensureApiClientConfiguredWithAuth();
const queryClient = getQueryClient();
await prefetchForHydration(queryClient, userQueries.me({ lang: locale }));

return (
  <HydrationBoundary state={dehydrateQueryClient(queryClient)}>
    <ProfileMain />
  </HydrationBoundary>
);
```

- Hami RSC imports configure/prefetch from `app/[locale]/internals-server`. `FormFieldProvider` comes from `internals-client`. Do not import `providers/index` from an RSC page.
- Shop uses that app's own `internals-server` / `internals-client`.
- The client child calls `useQuery(userQueries.me({ lang }))` with the same arguments.
- `await` prefetch. Parallel independent prefetches use `Promise.all`.
- Map DTO → form defaults before React Hook Form. Submit with the module mapper (`toUpdateUserDto`), never `body: { ...formData }`.
- Zustand stores committed data after a valid submit. It does not hold in-progress form state.
- A new private route prefix goes on the right list in `libs/next-api-runtime/src/auth/auth-guard.constants.ts`: `AUTH_GUARD_BASE_PRIVATE_PREFIXES` (both apps), `AUTH_GUARD_HAMIVEE_PRIVATE_PREFIXES` (Hami), or `AUTH_GUARD_SHOPIVEE_PRIVATE_PREFIXES` (Shop). There is no `AUTH_GUARD_PRIVATE_PREFIXES` export.
- User-facing strings go through i18n (`fa` and `en`). Hami `page.tsx` / `layout.tsx` export `generateMetadata` from the `pages` namespace.

## While building

Find call sites and existing catalogs with codebase-memory on project `ivee` (`search_graph`, `trace_path`, `get_code_snippet`). Then `check_index_coverage` for every file you cite. Read source when coverage is partial, stale, or metadata changed.

Also follow these skills for the UI and the query hooks: `vercel-react-best-practices`, `frontend-design`, `shadcn`, `vercel-composition-patterns`, `tanstack-query`. Their files live under `.agents/skills/<name>/SKILL.md`.

## Done when

- The user confirmed the operation list, and every rendered field exists on the generated DTO.
- The catalog wraps the generated factory; the page does not.
- RSC prefetch and client `useQuery` share one catalog entry.
- Anything the docs leave open was asked, not assumed.
