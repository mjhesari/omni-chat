# Which UI to study

Open the closest row. Copy **layout, seam, and mock placement** — not invented types. When the row’s mocks use local view types, still type **your** fixtures from the confirmed generated DTOs.

**Golden mock (read first):** [golden-ledger.mock-data.ts](golden-ledger.mock-data.ts) — filled `LedgerEntryResponseDto` + page DTO + thin view mapper. Copy that pattern into the feature `_mock/`.

| Work | Study | Notes |
| --- | --- | --- |
| Hami form page, UI until API fields exist | `apps/hami/app/[locale]/profile/education/` (`page.tsx`, `profile-education.tsx`, schema) | Thin RSC + `FormFieldProvider` + shared-ui fields; submit is local |
| Hami traits / interests (same pattern) | `apps/hami/app/[locale]/profile/skills/`, `…/interests/` | Same seam as education |
| Hami wallet presentational + API DTOs | `apps/hami/app/[locale]/profile/wallet/` (`_components/`, support-cards) | Live data today; model **typing** on DTO imports (`LedgerEntryResponseDto`, donation card DTOs). For create-ui, put fixtures in `_mock/` like the golden file |
| Hami support-cards buy catalog rows | `apps/hami/app/[locale]/profile/wallet/support-cards/buy/_components/` | `GetDonationCardsDefinitionDto` on rows/helpers |
| Hami `_mock/` folder layout | `apps/hami/app/[locale]/campaign/_mock/` + list/filter components | Folder convention only — prefer DTO types over local card types when your APIs exist |
| Hami forums mock modules | `apps/hami/app/[locale]/forums/_components/forum.mock-data.ts` | Co-located mock module pattern |
| Shop form shell | `apps/shop/app/[locale]/profile/edit/` | shared-ui fields + `FormFieldProvider`; for create-ui, mock `*Dto` instead of live query |

## Mock typing — Correct vs Incorrect

**Incorrect** — parallel UI types (do not copy this pattern for new work):

`apps/hami/app/[locale]/profile/_components/mock-profile.ts` defines `ProfileData` / `MockProfilePointCard` for the Figma tree instead of a generated profile/wallet DTO.

```ts
// ❌ Invented for the mock
export interface MockProfilePointCard {
  type: 'green' | 'yellow' | 'red';
  count: string;
  icon: string;
}
export const MOCK_PROFILE_POINT_CARDS: MockProfilePointCard[] = [/* … */];
```

**Correct** — see [golden-ledger.mock-data.ts](golden-ledger.mock-data.ts). Summary:

```ts
import type {
  GetTransactionsByOwnerKindResponseDto,
  LedgerEntryResponseDto,
} from '@negah/api-client';

// ✅ Inner DTO (not ApiEnvelope)
export const MOCK_LEDGER_ENTRY: LedgerEntryResponseDto = {
  id: 'entry-1',
  transactionId: 'txn-1',
  transactionType: 'wallet_charge',
  accountId: 'acct-1',
  direction: 'credit',
  amount: '150000',
  currency: 'IRR',
  balanceAfter: '150000',
  memo: null,
  createdAt: '2026-03-01T12:00:00.000Z',
};

export const MOCK_TRANSACTIONS_PAGE: GetTransactionsByOwnerKindResponseDto = {
  transactions: [MOCK_LEDGER_ENTRY],
  hasMore: false,
  nextCursor: null,
};
```

### View models (allowed)

DTO stays pure. Display-only shape comes from a mapper:

```ts
export type LedgerEntryRowView = {
  id: string;
  titleKey: string;
  amountLabel: string;
  isCredit: boolean;
};

export function toLedgerEntryRowView(
  entry: LedgerEntryResponseDto,
): LedgerEntryRowView {
  return {
    id: entry.id,
    titleKey: entry.transactionType,
    amountLabel: entry.amount,
    isCredit: entry.direction === 'credit',
  };
}
```

Do not put `icon`, `chipColor`, or formatted Persian strings onto `LedgerEntryResponseDto`.

## Anti-patterns to avoid

- Spreading a mock object into `defaultValues` / RHF without a mapper
- Mocking `{ ok: true, data: … }` when the UI consumes the unwrapped DTO
- Importing `@negah/api-client/react` “just for types” — use `import type` from the client package / DTO
- Putting mocks in a global `apps/<app>/mocks/` dump unrelated to the vertical
- Boolean props (`isWallet`, `isEmpty`, `isError`) on one mega-component — use composition or explicit variant components
- Restyling the whole app shell under `frontend-design` when a sibling route already defines the chrome
