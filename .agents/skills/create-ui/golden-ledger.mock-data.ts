/**
 * Reference-only golden mock for create-ui agents.
 * Copy this pattern into `apps/<app>/…/_mock/*.mock-data.ts`.
 * Do not import this file from app code.
 */
import type {
  GetTransactionsByOwnerKindResponseDto,
  LedgerEntryResponseDto,
} from '@negah/api-client';

/** Inner DTO — what catalogs expose after `selectEnvelopeData`. */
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

export const MOCK_LEDGER_ENTRIES_EMPTY: LedgerEntryResponseDto[] = [];

/** List/page DTO — mock the response body shape, not `{ ok, data }`. */
export const MOCK_TRANSACTIONS_PAGE: GetTransactionsByOwnerKindResponseDto = {
  transactions: [MOCK_LEDGER_ENTRY],
  hasMore: false,
  nextCursor: null,
};

/**
 * Thin view model — derived FROM the DTO for display only.
 * Icons, labels, formatting live here; do not add these fields to the DTO mock.
 */
export type LedgerEntryRowView = {
  id: string;
  titleKey: string;
  amountLabel: string;
  isCredit: boolean;
};

export function toLedgerEntryRowView(
  entry: LedgerEntryResponseDto,
): LedgerEntryRowView {
  const isCredit = entry.direction === 'credit';
  return {
    id: entry.id,
    titleKey: entry.transactionType,
    amountLabel: entry.amount,
    isCredit,
  };
}
