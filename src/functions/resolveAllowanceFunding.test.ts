import { describe, expect, it } from 'vitest';
import type { AllowanceFundingChange, Purchase } from '../data/schemas';
import { resolveAllowanceFunding } from './resolveAllowanceFunding';
import type { MonthlyPlan } from './monthlyAllowances';

const periods = [
  { id: 'dec-first', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'dec-second', startDate: '2026-12-18', endDate: '2026-12-30' },
  { id: 'january-id', startDate: '2026-12-31', endDate: '2027-01-14' },
  { id: 'jan-first', startDate: '2027-01-15', endDate: '2027-01-28' },
  { id: 'jan-second', startDate: '2027-01-29', endDate: '2027-02-11' },
  { id: 'feb-first', startDate: '2027-02-12', endDate: '2027-02-25' },
  { id: 'feb-second', startDate: '2027-02-26', endDate: '2027-03-11' },
  { id: 'mar-first', startDate: '2027-03-12', endDate: '2027-03-25' },
  { id: 'mar-second', startDate: '2027-03-26', endDate: '2027-04-08' },
] as const;
const limits = [{ allowanceId: 'food', periodId: null, amountCents: 100000, deleted: false }];
const plan: MonthlyPlan = {
  periods,
  monthlyIds: new Set(['food']),
  paycheckById: new Map([['food', 'second']]),
  trackingStartDate: '2026-12-04',
};
const purchase = (id: string, periodId: string, amountCents: number): Purchase => ({
  id,
  periodId,
  amountCents,
  date: periods.find((period) => period.id === periodId)?.startDate ?? '2027-01-15',
  allowanceId: 'food',
  deleted: false,
  updatedAt: '2027-01-01T00:00:00.000Z',
  updatedBy: '',
  note: '',
  enteredBy: '',
  miniBudgetLineId: null,
  merchant: '',
  splitId: null,
});
function firstEntry(move: AllowanceFundingChange) {
  const entry = move.proposal.entries[0];
  if (!entry) throw new Error('Expected a funding entry');
  return entry;
}
function change(scope: 'once' | 'future' = 'once'): AllowanceFundingChange {
  return {
    id: 'move',
    deleted: false,
    updatedAt: '2027-01-01T00:00:00.000Z',
    updatedBy: '',
    proposal: {
      destinationPeriodId: 'jan-first',
      effectiveDate: '2027-01-15',
      scope,
      placement: 'first',
      resolves: [],
      entries: [
        {
          allowanceId: 'food',
          windowId: 'food_2027-01',
          month: '2027-01',
          sourcePeriodId: 'jan-second',
          amountCents: 100000,
          protectedCents: 0,
          movableCents: 100000,
          legacyPaycheck: 'second',
          parentChangeId: null,
          purchases: [],
        },
      ],
    },
  };
}
function resolve(changes: AllowanceFundingChange[], purchases: Purchase[] = []) {
  return resolveAllowanceFunding(limits, purchases, { ...plan, fundingChanges: changes });
}

describe('forward-only allowance funding', () => {
  it('moves one January obligation without moving February or a paycheck identified by a shifted ID', () => {
    const result = resolve([change()]);
    expect(result.issues).toEqual([]);
    expect(result.periods.get('dec-second')?.deductions.get('food')).toBeUndefined();
    expect(result.periods.get('january-id')?.deductions.get('food')).toBeUndefined();
    expect(result.periods.get('jan-first')?.deductions.get('food')).toBe(100000);
    expect(result.periods.get('jan-second')?.deductions.get('food') ?? 0).toBe(0);
    expect(result.windows.find((window) => window.id === 'food_2027-02')?.periodId).toBe(
      'feb-second',
    );
  });
  it('changes future monthly placement without generating a second January obligation', () => {
    const result = resolve([change('future')]);
    expect(result.windows.filter((window) => window.id === 'food_2027-01')).toHaveLength(1);
    expect(result.windows.find((window) => window.id === 'food_2027-02')?.periodId).toBe(
      'feb-first',
    );
  });
  it('retains consumed source cents and existing direct charges, including recorded future purchases', () => {
    const existing = purchase('already-recorded', 'jan-second', 120000);
    const move = change();
    Object.assign(firstEntry(move), {
      protectedCents: 100000,
      movableCents: 0,
      purchases: [
        {
          purchaseId: existing.id,
          date: existing.date,
          periodId: existing.periodId,
          amountCents: existing.amountCents,
          updatedAt: existing.updatedAt,
          coverage: [{ windowId: 'food_2027-01', periodId: 'jan-second', amountCents: 100000 }],
          directCents: 20000,
        },
      ],
    });
    const result = resolve([move], [existing]);
    expect(result.purchases.get(existing.id)?.directCents).toBe(20000);
    expect(result.periods.get('jan-second')?.deductions.get('food')).toBe(100000);
    expect(result.periods.get('jan-first')?.deductions.get('food') ?? 0).toBe(0);
  });
  it('moves only the unused portion of partially consumed funding', () => {
    const existing = purchase('spent', 'jan-second', 20000);
    const move = change();
    Object.assign(firstEntry(move), {
      protectedCents: 20000,
      movableCents: 80000,
      purchases: [
        {
          purchaseId: existing.id,
          date: existing.date,
          periodId: existing.periodId,
          amountCents: existing.amountCents,
          updatedAt: existing.updatedAt,
          coverage: [{ windowId: 'food_2027-01', periodId: 'jan-second', amountCents: 20000 }],
          directCents: 0,
        },
      ],
    });
    const result = resolve([move], [existing, purchase('new', 'jan-first', 90000)]);
    expect(result.periods.get('jan-first')?.deductions.get('food')).toBe(80000);
    expect(result.periods.get('jan-second')?.deductions.get('food')).toBe(20000);
    expect(result.purchases.get('new')?.directCents).toBe(10000);
  });
  it('does not reimburse a recorded direct charge when funding is moved later', () => {
    const existing = purchase('early', 'jan-first', 30000);
    const move = change();
    move.proposal.destinationPeriodId = 'feb-first';
    move.proposal.placement = 'first';
    move.proposal.effectiveDate = '2027-01-29';
    firstEntry(move).purchases = [
      {
        purchaseId: existing.id,
        date: existing.date,
        periodId: existing.periodId,
        amountCents: existing.amountCents,
        updatedAt: existing.updatedAt,
        coverage: [],
        directCents: 30000,
      },
    ];
    const result = resolve([move], [existing]);
    expect(result.purchases.get('early')?.directCents).toBe(30000);
  });
  it('resets at renewal and releases unused cash forward, not into the original funding paycheck', () => {
    const result = resolve([change('future')], [purchase('spent', 'jan-first', 20000)]);
    expect(result.periods.get('jan-first')?.releasedCents).toBe(0);
    expect(result.periods.get('jan-second')?.releasedCents).toBe(0);
    expect(result.periods.get('feb-first')?.releasedCents).toBe(80000);
    expect(result.windows.find((window) => window.id === 'food_2027-02')?.amountCents).toBe(100000);
  });
  it('detects same-allowance forks without choosing a winner by ID or time', () => {
    const first = change('future');
    const second = change('future');
    second.id = 'another-device';
    second.proposal.destinationPeriodId = 'jan-second';
    const result = resolve([first, second]);
    expect(result.issues.some((issue) => issue.message.includes('competing'))).toBe(true);
  });
  it('blocks incomplete parents and unknown destination dates', () => {
    const move = change();
    firstEntry(move).parentChangeId = 'not-yet-pulled';
    expect(resolve([move]).issues.length).toBeGreaterThan(0);
    firstEntry(move).parentChangeId = null;
    move.proposal.destinationPeriodId = 'unknown';
    expect(resolve([move]).issues.length).toBeGreaterThan(0);
  });
  it('keeps a later approved recurring change when adding an earlier effective change', () => {
    const later = change('future');
    later.id = 'february-rule';
    later.proposal.destinationPeriodId = 'feb-second';
    later.proposal.effectiveDate = '2027-02-12';
    later.proposal.placement = 'second';
    Object.assign(firstEntry(later), {
      windowId: 'food_2027-02',
      month: '2027-02',
      sourcePeriodId: 'feb-first',
    });
    const earlier = change('future');
    firstEntry(earlier).parentChangeId = later.id;
    const result = resolve([later, earlier]);
    expect(result.windows.find((row) => row.month === '2027-02')?.periodId).toBe('feb-second');
    expect(result.windows.find((row) => row.month === '2027-03')?.periodId).toBe('mar-second');
  });
  it('rejects orphan purchase anchors and inconsistent original placement instead of trusting row order', () => {
    const move = change();
    const later = change();
    later.id = 'next';
    firstEntry(later).parentChangeId = move.id;
    firstEntry(later).legacyPaycheck = 'first';
    expect(resolve([move, later]).issues.length).toBeGreaterThan(0);
    const recorded = {
      ...purchase('anchored', 'jan-first', 20000),
      allowanceCoverage: {
        changeId: 'missing',
        windowId: 'food_2027-01',
        coveredCents: 20000,
        directCents: 0,
      },
    };
    expect(resolve([move], [recorded]).issues.length).toBeGreaterThan(0);
  });
});
