import { describe, expect, it } from 'vitest';
import { accountMiniBudgets } from './accountMiniBudgets';

const budget = { id: 'holiday', kind: 'miniBudget' as const, otherMoneyCents: 0, deleted: false };
const periods = [
  { id: 'first', startDate: '2027-01-01', endDate: '2027-01-14', deleted: false },
  { id: 'next', startDate: '2027-01-15', endDate: '2027-01-28', deleted: false },
];
const purchase = (id: string, amountCents: number, periodId = 'first', date = '2027-01-05') => ({
  id,
  allowanceId: budget.id,
  amountCents,
  periodId,
  date,
  deleted: false,
});
const funding = (id: string, amountCents: number, periodId = 'first') => ({
  id,
  allowanceId: budget.id,
  amountCents,
  periodId,
  source: 'paycheck' as const,
  goalId: null,
  deleted: false,
});
const run = (changes: Partial<Parameters<typeof accountMiniBudgets>[0]> = {}) =>
  accountMiniBudgets({
    allowances: [budget],
    payPeriods: periods,
    purchases: [],
    funding: [],
    ...changes,
  });

describe('chronological mini budget accounting', () => {
  it('does not treat unrelated imported calendar overlaps as conflicting mini budget references', () => {
    const result = run({
      payPeriods: [
        ...periods,
        { id: 'unrelated-old', startDate: '2026-12-20', endDate: '2027-01-14', deleted: false },
      ],
      funding: [funding('reserve', 30000)],
      purchases: [purchase('buy', 10000)],
    });
    expect(result.issues).toEqual([]);
    const conflicting = run({
      payPeriods: periods.map((row) =>
        row.id === 'next' ? { ...row, startDate: '2027-01-10' } : row,
      ),
      funding: [funding('reserve', 30000), funding('later', 10000, 'next')],
      purchases: [purchase('buy', 10000)],
    });
    expect(conflicting.issues.join(' ')).toMatch(/overlap/i);
  });
  it('never uses a later paycheck to reimburse an earlier purchase', () => {
    const purchases = [purchase('old', 37000), purchase('new', 10000, 'next', '2027-01-20')];
    const before = run({ purchases });
    const after = run({ purchases, funding: [funding('later', 116000, 'next')] });
    expect(before.directByPeriod.get('first')).toBe(37000);
    expect(after.directByPeriod.get('first')).toBe(37000);
    expect(after.directByPeriod.get('next') ?? 0).toBe(0);
    expect(
      run({
        purchases,
        funding: [funding('later', 116000, 'next')],
        asOf: '2027-01-14',
      }).reserves.get('later')?.remainingCents,
    ).toBe(116000);
    expect(after.reserves.get('later')?.remainingCents).toBe(106000);
  });

  it.each([10000, 35000])('counts a same-paycheck reservation and a %i purchase once', (amount) => {
    const result = run({
      funding: [funding('reserve', 30000)],
      purchases: [purchase('buy', amount)],
    });
    expect(
      (result.reservationsByPeriod.get('first') ?? 0) + (result.directByPeriod.get('first') ?? 0),
    ).toBe(Math.max(30000, amount));
    expect(result.reserves.get('reserve')?.remainingCents).toBe(Math.max(30000 - amount, 0));
  });

  it('uses earlier reserves first and never carries unfunded spending as negative reserve debt', () => {
    const result = run({
      funding: [funding('old-reserve', 20000), funding('new-reserve', 30000, 'next')],
      purchases: [purchase('first-buy', 25000), purchase('next-buy', 10000, 'next', '2027-01-20')],
    });
    expect(result.directByPeriod.get('first')).toBe(5000);
    expect(result.reserves.get('new-reserve')?.remainingCents).toBe(20000);
    for (const coverage of result.purchaseCoverage.values())
      expect(
        coverage.directCents + coverage.sources.reduce((sum, source) => sum + source.cents, 0),
      ).toBe(coverage.amountCents);
  });

  it('does not let a dated top-up reimburse already recorded same-day or earlier purchases', () => {
    const result = run({
      funding: [
        {
          ...funding('top-up', 10000),
          source: 'other',
          periodId: null,
          availableDate: '2027-01-05',
          excludedPurchaseIds: ['old'],
        },
      ],
      purchases: [
        purchase('earlier', 2000, 'first', '2027-01-04'),
        purchase('old', 3000),
        purchase('after', 4000),
      ],
    });
    expect(result.directByPeriod.get('first')).toBe(5000);
    expect(result.reserves.get('top-up')?.remainingCents).toBe(6000);
  });

  it('reports unknown external availability rather than claiming a reliable balance', () => {
    const result = run({
      funding: [
        { ...funding('unknown', 10000), source: 'savings', periodId: null, goalId: 'goal' },
      ],
    });
    expect(result.issues.join(' ')).toMatch(/availability|available/i);
    expect(result.reserves.get('unknown')?.addedCents).toBe(10000);
  });

  it('shares a linked plan without a second paycheck reservation and uses actual backing first', () => {
    const link = {
      id: 'link',
      allowanceId: budget.id,
      goalId: 'goal',
      linkedDate: '2027-01-01',
      unlinkedDate: null,
      preservedPurchaseIds: [],
      deleted: false,
    };
    const sources = [
      {
        ...funding('plan-ref', 30000),
        goalId: 'goal',
        savingsLinkId: 'link',
        sourceKind: 'linkedPlan' as const,
        sourceRecordId: 'plan',
      },
    ];
    const base = { funding: sources, links: [link], purchases: [purchase('buy', 10000)] };
    const pending = run({
      ...base,
      savingsPlans: [
        {
          id: 'plan',
          goalId: 'goal',
          periodId: 'first',
          amountCents: 30000,
          isTransferred: false,
          transferredCents: 0,
          deleted: false,
        },
      ],
    });
    expect(pending.reservationsByPeriod.size).toBe(0);
    expect(pending.directByPeriod.size).toBe(0);
    expect(pending.purchaseCoverage.get('buy')?.sources[0]?.actualSavingsCents).toBe(0);
    const actual = run({
      ...base,
      savingsPlans: [
        {
          id: 'plan',
          goalId: 'goal',
          periodId: 'first',
          amountCents: 30000,
          isTransferred: true,
          transferredCents: 30000,
          deleted: false,
        },
      ],
    });
    expect(actual.reserves.get('plan-ref')?.remainingCents).toBe(20000);
    expect(actual.purchaseCoverage.get('buy')?.sources[0]?.actualSavingsCents).toBe(10000);
  });

  it('preserves spent savings on unlink, but detaches unspent and future forecast money', () => {
    const result = run({
      links: [
        {
          id: 'link',
          allowanceId: budget.id,
          goalId: 'goal',
          linkedDate: '2027-01-01',
          unlinkedDate: '2027-01-06',
          preservedPurchaseIds: ['old'],
          deleted: false,
        },
      ],
      funding: [
        {
          ...funding('opening', 20000),
          source: 'savings',
          periodId: null,
          goalId: 'goal',
          sourceKind: 'linkedOpening',
          savingsLinkId: 'link',
          availableDate: '2027-01-01',
        },
      ],
      purchases: [purchase('old', 15000), purchase('later', 4000, 'first', '2027-01-07')],
    });

    expect(result.purchaseCoverage.get('old')?.directCents).toBe(0);
    expect(result.directByPeriod.get('first')).toBe(4000);
    expect(result.reserves.get('opening')).toMatchObject({
      consumedCents: 15000,
      detachedCents: 5000,
      remainingCents: 0,
    });
  });

  it('preserves the availability of older actual transfers when a later increment is recorded', () => {
    const result = run({
      asOf: '2027-01-10',
      links: [
        {
          id: 'link',
          allowanceId: budget.id,
          goalId: 'goal',
          linkedDate: '2027-01-01',
          unlinkedDate: null,
          preservedPurchaseIds: [],
          deleted: false,
        },
      ],
      funding: [
        {
          ...funding('plan-ref', 30000),
          goalId: 'goal',
          savingsLinkId: 'link',
          sourceKind: 'linkedPlan',
          sourceRecordId: 'plan',
        },
      ],
      savingsPlans: [
        {
          id: 'plan',
          goalId: 'goal',
          periodId: 'first',
          amountCents: 30000,
          isTransferred: false,
          transferredCents: 20000,
          date: '2027-01-12',
          transferredLots: [
            { date: '2027-01-02', cents: 10000 },
            { date: '2027-01-12', cents: 10000 },
          ],
          deleted: false,
        },
      ],
      purchases: [purchase('buy', 15000)],
    });
    expect(result.purchaseCoverage.get('buy')?.sources[0]?.actualSavingsCents).toBe(10000);
    expect(result.directByPeriod.size).toBe(0);
  });

  it('releases only unspent reserve and credits the destination without rewriting its source paycheck', () => {
    const result = run({
      funding: [funding('reserve', 30000)],
      purchases: [purchase('buy', 10000)],
      releases: [
        {
          id: 'release',
          allowanceId: budget.id,
          date: '2027-01-16',
          amountCents: 20000,
          destination: 'paycheck',
          periodId: 'next',
          goalId: null,
          sources: [{ fundingId: 'reserve', cents: 20000 }],
          deleted: false,
        },
      ],
    });
    expect(result.reservationsByPeriod.get('first')).toBe(30000);
    expect(result.releaseCreditsByPeriod.get('next')).toBe(20000);
    expect(result.reserves.get('reserve')).toMatchObject({
      consumedCents: 10000,
      releasedCents: 20000,
      remainingCents: 0,
    });
    const invalid = run({
      funding: [funding('reserve', 10000)],
      releases: [
        {
          id: 'release',
          allowanceId: budget.id,
          date: '2027-01-16',
          amountCents: 20000,
          destination: 'paycheck',
          periodId: 'next',
          goalId: null,
          sources: [{ fundingId: 'reserve', cents: 20000 }],
          deleted: false,
        },
      ],
    });
    expect(invalid.issues.join(' ')).toMatch(/release/i);
    expect(invalid.releaseCreditsByPeriod.size).toBe(0);
  });

  it('freezes closed-link reservation coverage without losing actual fulfillment of already-used money', () => {
    const base = {
      links: [
        {
          id: 'link',
          allowanceId: budget.id,
          goalId: 'goal',
          linkedDate: '2027-01-01',
          unlinkedDate: '2027-01-06',
          preservedPurchaseIds: ['buy'],
          deleted: false,
        },
      ],
      funding: [
        {
          ...funding('plan-ref', 20000),
          goalId: 'goal',
          savingsLinkId: 'link',
          sourceKind: 'linkedPlan' as const,
          sourceRecordId: 'plan',
          transferredCents: 0,
        },
      ],
      purchases: [purchase('buy', 25000)],
    };
    const laterPlan = {
      id: 'plan',
      goalId: 'goal',
      periodId: 'first',
      amountCents: 40000,
      isTransferred: false,
      transferredCents: 0,
      date: '2027-01-07',
      deleted: false,
    };
    const pending = run({ ...base, savingsPlans: [laterPlan] });
    expect(pending.directByPeriod.get('first')).toBe(5000);
    expect(pending.reserves.get('plan-ref')).toMatchObject({
      addedCents: 20000,
      consumedCents: 20000,
    });
    const fulfilled = run({
      ...base,
      savingsPlans: [{ ...laterPlan, isTransferred: true, transferredCents: 40000 }],
    });
    expect(fulfilled.directByPeriod.get('first')).toBe(5000);
    expect(fulfilled.purchaseCoverage.get('buy')?.sources[0]?.actualSavingsCents).toBe(20000);
  });

  it('does not apply future purchases, releases, or unlinking to a current snapshot', () => {
    const result = run({
      asOf: '2027-01-05',
      funding: [funding('reserve', 30000)],
      purchases: [purchase('future', 10000, 'next', '2027-01-20')],
      releases: [
        {
          id: 'release',
          allowanceId: budget.id,
          date: '2027-01-16',
          amountCents: 20000,
          destination: 'paycheck',
          periodId: 'next',
          goalId: null,
          sources: [{ fundingId: 'reserve', cents: 20000 }],
          deleted: false,
        },
      ],
    });
    expect(result.reserves.get('reserve')?.remainingCents).toBe(30000);
    expect(result.releaseCreditsByPeriod.size).toBe(0);
  });
});
