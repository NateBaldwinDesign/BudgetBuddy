import type { BillOccurrence, IncomeEntry, Purchase } from '../data/schemas';
import type { BankRow } from './parseChaseCheckingCsv';
import { addDays, type PlainDate } from './plainDate';

type PurchaseItem = Pick<Purchase, 'id' | 'date' | 'amountCents' | 'merchant' | 'note'>;
type BillItem = Pick<
  BillOccurrence,
  'id' | 'name' | 'dueDate' | 'plannedAmountCents' | 'actualAmountCents' | 'isPaid' | 'paidDate'
>;
type IncomeItem = Pick<
  IncomeEntry,
  'id' | 'name' | 'date' | 'expectedCents' | 'actualCents' | 'isReceived'
>;

export type AppItem<P = PurchaseItem, B = BillItem, I = IncomeItem> =
  { kind: 'purchase'; item: P } | { kind: 'bill'; item: B } | { kind: 'income'; item: I };

export interface BankMatch<P = PurchaseItem, B = BillItem, I = IncomeItem> {
  bank: BankRow;
  app: AppItem<P, B, I>;
}

export interface BankMatchResult<P = PurchaseItem, B = BillItem, I = IncomeItem> {
  matched: BankMatch<P, B, I>[];
  possible: (BankMatch<P, B, I> & {
    reason: 'notMarkedPaid' | 'amountDiffers' | 'notMarkedReceived';
  })[];
  onlyInBank: BankRow[];
  /** Counted in the app (bought, paid, received) but not in the bank file — often still pending. */
  notInBankYet: AppItem<P, B, I>[];
}

/** Days an app date may be before (`early`) or after (`late`) the bank's posting date. */
const WINDOWS = {
  purchase: { early: 5, late: 1 },
  bill: { early: 5, late: 3 },
  income: { early: 3, late: 3 },
} as const;
const PURCHASE_MATCH_TOLERANCE_CENTS = 100;

const IGNORED_WORDS = new Set([
  'the',
  'inc',
  'payment',
  'pmt',
  'ach',
  'card',
  'online',
  'purchase',
  'autopay',
]);

function toWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((word) => word.length >= 3 && !IGNORED_WORDS.has(word)),
  );
}

function sharesWord(first: string, second: string): boolean {
  const words = toWords(second);
  return [...toWords(first)].some((word) => words.has(word));
}

function hasSameMerchant(first: string, second: string): boolean {
  const firstWords = toWords(first);
  const secondWords = toWords(second);
  return (
    firstWords.size > 0 &&
    secondWords.size > 0 &&
    ([...firstWords].every((word) => secondWords.has(word)) ||
      [...secondWords].every((word) => firstWords.has(word)))
  );
}

function dayDistance(from: PlainDate, to: PlainDate): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

function isInWindow(itemDate: PlainDate, bankDate: PlainDate, kind: AppItem['kind']): boolean {
  const { early, late } = WINDOWS[kind];
  return itemDate >= addDays(bankDate, -early) && itemDate <= addDays(bankDate, late);
}

interface Candidate<P, B, I> {
  app: AppItem<P, B, I>;
  date: PlainDate;
  /** Signed like the bank: money out is below zero. */
  amountCents: number;
  name: string;
  isCounted: boolean;
}

/**
 * Compares posted bank rows with purchases, bills, and money in. Read-only: it only sorts
 * things into matched, possible, only in the bank, and not in the bank yet.
 */
export function matchBankToApp<P extends PurchaseItem, B extends BillItem, I extends IncomeItem>({
  bankRows,
  purchases,
  bills,
  incomeEntries,
}: {
  bankRows: readonly BankRow[];
  purchases: readonly P[];
  bills: readonly B[];
  incomeEntries: readonly I[];
}): BankMatchResult<P, B, I> {
  const result: BankMatchResult<P, B, I> = {
    matched: [],
    possible: [],
    onlyInBank: [],
    notInBankYet: [],
  };
  if (bankRows.length === 0) return result;

  const candidates: Candidate<P, B, I>[] = [
    ...purchases.map((item) => ({
      app: { kind: 'purchase' as const, item },
      date: item.date,
      amountCents: -item.amountCents,
      name: item.merchant || item.note,
      isCounted: true,
    })),
    ...bills.map((item) => ({
      app: { kind: 'bill' as const, item },
      date: item.paidDate ?? item.dueDate,
      amountCents: -(item.actualAmountCents ?? item.plannedAmountCents),
      name: item.name,
      isCounted: item.isPaid,
    })),
    ...incomeEntries.map((item) => ({
      app: { kind: 'income' as const, item },
      date: item.date,
      amountCents: item.actualCents ?? item.expectedCents,
      name: item.name,
      isCounted: item.isReceived,
    })),
  ];
  const used = new Set<Candidate<P, B, I>>();
  const sortedBankRows = [...bankRows].sort((first, second) =>
    first.date.localeCompare(second.date),
  );

  const findBest = (row: BankRow, fits: (candidate: Candidate<P, B, I>) => boolean) => {
    const fitting = candidates.filter(
      (candidate) =>
        !used.has(candidate) &&
        isInWindow(candidate.date, row.date, candidate.app.kind) &&
        fits(candidate),
    );
    fitting.sort(
      (first, second) =>
        Math.abs(dayDistance(first.date, row.date)) -
          Math.abs(dayDistance(second.date, row.date)) ||
        Number(sharesWord(second.name, row.description)) -
          Number(sharesWord(first.name, row.description)) ||
        Math.abs(first.amountCents - row.amountCents) -
          Math.abs(second.amountCents - row.amountCents),
    );
    const best = fitting[0];
    if (best) used.add(best);
    return best;
  };

  const unmatched: BankRow[] = [];
  for (const row of sortedBankRows) {
    const exact = findBest(
      row,
      (candidate) => candidate.isCounted && candidate.amountCents === row.amountCents,
    );
    if (exact) result.matched.push({ bank: row, app: exact.app });
    else unmatched.push(row);
  }

  for (const row of unmatched) {
    const isSameAmount = (candidate: Candidate<P, B, I>) =>
      candidate.amountCents === row.amountCents;
    // Paychecks vary a little and the bank names the employer, not "Paycheck".
    const isCloseIncome = (candidate: Candidate<P, B, I>) =>
      candidate.app.kind === 'income' &&
      Math.abs(candidate.amountCents - row.amountCents) * 10 <= Math.abs(candidate.amountCents);
    const possible =
      findBest(
        row,
        (candidate) =>
          candidate.app.kind === 'purchase' &&
          Math.sign(candidate.amountCents) === Math.sign(row.amountCents) &&
          Math.abs(candidate.amountCents - row.amountCents) <= PURCHASE_MATCH_TOLERANCE_CENTS &&
          hasSameMerchant(candidate.name, row.description),
      ) ??
      findBest(
        row,
        (candidate) =>
          candidate.app.kind !== 'purchase' &&
          Math.sign(candidate.amountCents) === Math.sign(row.amountCents) &&
          (isSameAmount(candidate) ||
            isCloseIncome(candidate) ||
            sharesWord(candidate.name, row.description)),
      );
    if (!possible) {
      result.onlyInBank.push(row);
      continue;
    }
    const reason = possible.isCounted
      ? 'amountDiffers'
      : possible.app.kind === 'income'
        ? 'notMarkedReceived'
        : 'notMarkedPaid';
    result.possible.push({ bank: row, app: possible.app, reason });
  }

  const firstBankDate = sortedBankRows[0]?.date ?? '';
  result.notInBankYet = candidates
    .filter(
      (candidate) => candidate.isCounted && !used.has(candidate) && candidate.date >= firstBankDate,
    )
    .sort((first, second) => first.date.localeCompare(second.date))
    .map((candidate) => candidate.app);
  return result;
}
