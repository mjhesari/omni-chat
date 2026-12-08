# Which screen to study

Open the closest row and match its catalog, prefetch, and client `useQuery` / `useMutation`. Do not mix Hami configure helpers into Shop or the reverse.

| Work | Study | Catalog |
| --- | --- | --- |
| Hami authenticated profile read | `apps/hami/app/[locale]/profile/page.tsx` and `profile-main` | `userQueries` in `apps/hami/lib/api/users.ts` |
| Hami profile edit / section forms | `apps/hami/app/[locale]/profile/` edit and section components | `userQueries` + `userMutations` in `apps/hami/lib/api/users.ts`; mappers in `user.types.ts` and `profile-section-form.types.ts` |
| Hami public list | `docs/en/16-adding-api-features.md` §7 and `apps/hami/app/[locale]/ngos/` | `ngoQueries` in `@negah/ngo` |
| Hami explore / statistics (there is no `test-eco` route in the tree) | `apps/hami/app/[locale]/explore/` | `explorerQueries` in `apps/hami/lib/api/explore.ts` |
| Shop authenticated profile | `apps/shop/app/[locale]/profile/page.tsx` and `profile-main` | `shopUserQueries.me` in `apps/shop/lib/api/account.ts` |
| Shop profile subpages (addresses, favorites) | `apps/shop/app/[locale]/profile/addresses/` and sibling routes | `shopUserQueries` in `apps/shop/lib/api/account.ts` |
| Shop multi-step create flow (prefetch + mutations + local draft) | `apps/shop/app/[locale]/create-shop/` | `app/[locale]/create-shop/index.ts` re-exports `shopCreateStoreQueries` / `shopRegisterMutations` from `lib/api/create-shop.ts`, plus the account, billing, and catalog names that wizard uses |
| Shop categories and product search | `apps/shop/app/[locale]/categories/`, `apps/shop/app/[locale]/search/` | `catalogQueries` in `apps/shop/lib/api/catalog.ts` |
| Shop product detail | `apps/shop/app/[locale]/product/` | `productQueries.show` |
| Shop seller dashboard | `apps/shop/app/[locale]/profile/shop/[shopId]/` (`shop-dashboard.tsx`) | `shopDashboardQueries` in `apps/shop/lib/api/dashboard/show.ts` |
| Shop seller orders (pending / preparing) | `apps/shop/app/[locale]/profile/shop/[shopId]/orders/` | `shopOrderQueries` in `apps/shop/lib/api/dashboard/orders.ts` |
| Hami campaign create | `apps/hami/app/[locale]/campaign/` | `campaignMutations` + `toCreateCampaignDto` in `apps/hami/lib/api/campaign.ts` (OpenAPI zeros — docs/en/14 §3a) |

Create-shop keeps the in-progress draft in its own store and sends each step through a catalog mutation. Copy that split. Do not put React Hook Form state in the store.
