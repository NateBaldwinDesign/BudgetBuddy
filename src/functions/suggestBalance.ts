import { latestSafePayDate } from './latestSafePayDate';
import { listAllowedPeriods } from './listAllowedPeriods';
import type { PlainDate } from './plainDate';

/** How many paychecks (this one and the next ones) balancing looks at. */
export const BALANCE_PERIOD_COUNT = 6;

export interface BalanceItem {
  id: string;
  name: string;
  amountCents: number;
  dueDate: PlainDate;
  periodId: string;
  graceDays: number;
  /** Paid or locked bills count toward totals but never move. */
  isFixed: boolean;
}

interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface BalanceInput {
  items: readonly BalanceItem[];
  periods: readonly PeriodRange[];
  today: PlainDate;
  windowSize: number;
  /** Only balance these paychecks (from this one and the next 5). Leave out to use all of them. */
  periodIds?: ReadonlySet<string>;
}

export interface PeriodTotal {
  periodId: string;
  startDate: PlainDate;
  totalCents: number;
}

export interface BalanceMove {
  itemId: string;
  name: string;
  amountCents: number;
  fromPeriodId: string;
  toPeriodId: string;
  dueDate: PlainDate;
  /** The last safe day to pay: due date plus grace days. */
  payBy: PlainDate;
}

export interface BalanceSuggestion {
  moves: BalanceMove[];
  before: PeriodTotal[];
  after: PeriodTotal[];
}

interface Movable {
  item: BalanceItem;
  original: number;
  allowed: number[];
}

/** Sum of squared totals: lower means more even, since the overall sum never changes. */
const unevenness = (totals: readonly number[]) =>
  totals.reduce((sum, total) => sum + total * total, 0);

const byLargestFirst = (a: BalanceItem, b: BalanceItem) =>
  b.amountCents - a.amountCents || a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id);

function totalsFor(
  fixedTotals: readonly number[],
  movables: readonly Movable[],
  placement: readonly number[],
) {
  const totals = [...fixedTotals];
  movables.forEach((movable, index) => {
    const period = placement[index] ?? movable.original;
    totals[period] = (totals[period] ?? 0) + movable.item.amountCents;
  });
  return totals;
}

/** Moves and swaps bills between allowed paychecks while that makes totals more even. */
function improve(
  movables: readonly Movable[],
  start: readonly number[],
  fixedTotals: readonly number[],
) {
  const placement = [...start];
  const totals = totalsFor(fixedTotals, movables, placement);
  let changed = true;
  while (changed) {
    changed = false;
    movables.forEach((movable, index) => {
      const from = placement[index] ?? movable.original;
      const amount = movable.item.amountCents;
      let best = from;
      let bestChange = 0;
      for (const to of movable.allowed) {
        const change = 2 * amount * ((totals[to] ?? 0) - (totals[from] ?? 0) + amount);
        if (to !== from && change < bestChange) {
          best = to;
          bestChange = change;
        }
      }
      if (best !== from) {
        totals[from] = (totals[from] ?? 0) - amount;
        totals[best] = (totals[best] ?? 0) + amount;
        placement[index] = best;
        changed = true;
      }
    });
    for (let first = 0; first < movables.length; first += 1) {
      for (let second = first + 1; second < movables.length; second += 1) {
        const firstPeriod = placement[first] ?? 0;
        const secondPeriod = placement[second] ?? 0;
        const firstMovable = movables[first];
        const secondMovable = movables[second];
        if (!firstMovable || !secondMovable || firstPeriod === secondPeriod) continue;
        if (!firstMovable.allowed.includes(secondPeriod)) continue;
        if (!secondMovable.allowed.includes(firstPeriod)) continue;
        const difference = firstMovable.item.amountCents - secondMovable.item.amountCents;
        const change =
          2 * difference * ((totals[secondPeriod] ?? 0) - (totals[firstPeriod] ?? 0) + difference);
        if (change < 0) {
          totals[firstPeriod] = (totals[firstPeriod] ?? 0) - difference;
          totals[secondPeriod] = (totals[secondPeriod] ?? 0) + difference;
          placement[first] = secondPeriod;
          placement[second] = firstPeriod;
          changed = true;
        }
      }
    }
  }
  return placement;
}

/** Puts the largest bills first into the allowed paycheck with the lowest total. */
function placeLargestFirst(movables: readonly Movable[], fixedTotals: readonly number[]) {
  const totals = [...fixedTotals];
  const placement = movables.map((movable) => movable.original);
  movables.forEach((movable, index) => {
    let best = movable.original;
    for (const option of [...movable.allowed].reverse()) {
      if ((totals[option] ?? 0) < (totals[best] ?? 0) || !movable.allowed.includes(best))
        best = option;
    }
    placement[index] = best;
    totals[best] = (totals[best] ?? 0) + movable.item.amountCents;
  });
  return placement;
}

/** Undoes any suggested move that isn't needed to keep the totals as even. */
function dropNeedlessMoves(
  movables: readonly Movable[],
  start: readonly number[],
  fixedTotals: readonly number[],
) {
  const placement = [...start];
  let changed = true;
  while (changed) {
    changed = false;
    movables.forEach((movable, index) => {
      if (placement[index] === movable.original) return;
      const reverted = [...placement];
      reverted[index] = movable.original;
      if (
        unevenness(totalsFor(fixedTotals, movables, reverted)) <=
        unevenness(totalsFor(fixedTotals, movables, placement))
      ) {
        placement[index] = movable.original;
        changed = true;
      }
    });
  }
  return placement;
}

const countMoves = (movables: readonly Movable[], placement: readonly number[]) =>
  movables.filter((movable, index) => placement[index] !== movable.original).length;

/**
 * Suggests which paycheck each bill should come from so this paycheck and the next 5 have
 * about the same bill totals. Never places a bill after its due date plus grace days, more
 * than `windowSize` paychecks early, or in a paycheck that has ended. Same input, same answer.
 */
export function suggestBalance({
  items,
  periods,
  today,
  windowSize,
  periodIds,
}: BalanceInput): BalanceSuggestion {
  const window = [...periods]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .filter((period) => period.endDate >= today)
    .slice(0, BALANCE_PERIOD_COUNT);
  const indexOf = new Map(window.map((period, index) => [period.id, index]));
  const isChosen = (index: number) => !periodIds || periodIds.has(window[index]?.id ?? '');
  const fixedTotals = window.map(() => 0);
  const movables: Movable[] = [];

  for (const item of [...items].sort(byLargestFirst)) {
    const original = indexOf.get(item.periodId);
    if (original === undefined || !isChosen(original)) continue;
    const allowed = listAllowedPeriods(item, window, { today, windowSize })
      .map((id) => indexOf.get(id))
      .filter((index) => index !== undefined)
      .filter(isChosen);
    if (item.isFixed || allowed.length === 0)
      fixedTotals[original] = (fixedTotals[original] ?? 0) + item.amountCents;
    else movables.push({ item, original, allowed });
  }

  const unchanged = movables.map((movable) => movable.original);
  const candidates = [
    improve(movables, unchanged, fixedTotals),
    improve(movables, placeLargestFirst(movables, fixedTotals), fixedTotals),
  ].map((placement) => dropNeedlessMoves(movables, placement, fixedTotals));
  const score = (placement: readonly number[]) => [
    unevenness(totalsFor(fixedTotals, movables, placement)),
    countMoves(movables, placement),
  ];
  const [best = unchanged] = [...candidates].sort((a, b) => {
    const [aUneven = 0, aMoves = 0] = score(a);
    const [bUneven = 0, bMoves = 0] = score(b);
    return aUneven - bUneven || aMoves - bMoves;
  });

  const toTotals = (placement: readonly number[]): PeriodTotal[] => {
    const totals = totalsFor(fixedTotals, movables, placement);
    return window
      .map((period, index) => ({
        periodId: period.id,
        startDate: period.startDate,
        totalCents: totals[index] ?? 0,
      }))
      .filter((_total, index) => isChosen(index));
  };
  const moves = movables
    .map((movable, index) => ({ movable, to: best[index] ?? movable.original }))
    .filter(({ movable, to }) => to !== movable.original)
    .map(({ movable: { item, original }, to }) => ({
      itemId: item.id,
      name: item.name,
      amountCents: item.amountCents,
      fromPeriodId: window[original]?.id ?? item.periodId,
      toPeriodId: window[to]?.id ?? item.periodId,
      dueDate: item.dueDate,
      payBy: latestSafePayDate(item.dueDate, item.graceDays),
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.itemId.localeCompare(b.itemId));

  return { moves, before: toTotals(unchanged), after: toTotals(best) };
}
