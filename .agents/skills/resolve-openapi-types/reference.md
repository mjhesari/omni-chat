# OpenAPI symbol lookup

## File map

| Need | Hami | Shop |
| --- | --- | --- |
| Path, method, `operationId`, tag, schemas | `libs/api-client/openapi.json` | `libs/api-client-shop/openapi-shop.json` |
| `*Data`, `*Response`, `*Error`, DTOs | `libs/api-client/src/generated/types.gen.ts` | `libs/api-client-shop/src/generated/types.gen.ts` |
| `*Options`, `*Mutation`, `*InfiniteOptions`, keys | `libs/api-client/src/generated/@tanstack/react-query.gen.ts` | `libs/api-client-shop/src/generated/@tanstack/react-query.gen.ts` |
| SDK functions (factories call these; catalogs do not) | `libs/api-client/src/generated/sdk.gen.ts` | `libs/api-client-shop/src/generated/sdk.gen.ts` |
| Import barrels | `@negah/api-client`, `@negah/api-client/react` | `@negah/api-client-shop`, `@negah/api-client-shop/react` |

## Suffixes

| Suffix | Meaning |
| --- | --- |
| `Data` | Input to the factory. Use only `query`, `path`, `headers`, `body`. |
| `Response` | Value returned by `queryFn` / `mutationFn` (usually the envelope). |
| `Error` | Thrown error type for that operation. |
| DTO name with no suffix | Inner `data` after `selectEnvelopeData`. |
| `Options` | `queryOptions` to spread into `defineQuery`. |
| `InfiniteOptions` | Infinite-list factory. Skip unless the page paginates with a cursor. |
| `Mutation` | Factory to pass to `defineMutation`. |
| `QueryKey` / `MutationKey` | Debugging only. Normal catalogs use `Options` / `Mutation`. |

Catalog arg types come from `Data`, not from a hand-written interface:

```ts
export type CategoriesPath = NonNullable<
  CatalogProductInfoCategoriesGetCategoriesByParentData['path']
>;
```

Live pairs:

| Spec | Factory | Request type |
| --- | --- | --- |
| Hami `getMe` | `getMeOptions` | `GetMeData` |
| Shop `IdentityAuthProfile` | `identityAuthProfileOptions` | `IdentityAuthProfileData` |
| Shop `CatalogProductInfoCategories` | `catalogProductInfoCategoriesOptions` | `CatalogProductInfoCategoriesData` |

## Grep (PowerShell, repo root)

```powershell
rg '"operationId": "getMe"' libs/api-client/openapi.json
rg "export (const|type|interface) GetMe" libs/api-client/src/generated/types.gen.ts
rg "export const getMeOptions" libs/api-client/src/generated/@tanstack/react-query.gen.ts
```

Swap the package path for Shop. Search the operationId string and the derived prefix. Do not search an old `Controller_` name unless that string is still in the spec.

## What not to do

| Don't | Why |
| --- | --- |
| Hand-build `queryKey: ['shops', id]` | hey-api keys include `_id`, `baseUrl`, and OpenAPI tags |
| Call `sdk.gen.ts` from a page or catalog | The `*Options` / `*Mutation` factory already calls it |
| Import `/react` from a page | Pages import `@negah/<domain>` catalogs |
| Copy a type from the other app's client | Hami and Shop specs are different packages |
