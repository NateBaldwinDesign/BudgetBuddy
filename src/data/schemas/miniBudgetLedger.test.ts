import { describe, expect, it } from 'vitest';
import { ENTITY_SCHEMAS } from './entities';

const meta = { id: 'row', updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: '', deleted: false };

describe('mini budget ledger schemas', () => {
  it('keeps each savings transfer date and leaves legacy transfers without invented lots', () => {
    const plan = {
      ...meta,
      goalId: 'goal',
      periodId: 'p',
      date: '2026-12-01',
      amountCents: 300,
      transferredCents: 300,
    };
    const transferredLots = [
      { date: '2026-12-01', cents: 100 },
      { date: '2026-12-10', cents: 200 },
    ];
    expect(ENTITY_SCHEMAS.savingsPlans.parse({ ...plan, transferredLots }).transferredLots).toEqual(
      transferredLots,
    );
    expect(ENTITY_SCHEMAS.savingsPlans.parse(plan)).not.toHaveProperty('transferredLots');
  });

  it.each([
    [{ date: '2026-02-30', cents: 100 }],
    [{ date: '2026-12-01', cents: 0 }],
    [{ date: '2026-12-01', cents: -100 }],
    [{ date: '2026-12-01', cents: 1.5 }],
  ])('rejects invalid savings transfer provenance %j', (transferredLots) => {
    expect(
      ENTITY_SCHEMAS.savingsPlans.safeParse({
        ...meta,
        goalId: 'goal',
        periodId: 'p',
        date: '2026-12-01',
        amountCents: 300,
        transferredLots,
      }).success,
    ).toBe(false);
  });
  it('keeps legacy savings readable without inventing an availability date', () => {
    const row = ENTITY_SCHEMAS.miniBudgetFunding.parse({
      ...meta,
      allowanceId: 'mini',
      source: 'savings',
      goalId: 'goal',
      amountCents: 100,
    });
    expect(row).toMatchObject({ availableDate: null, sourceKind: null, excludedPurchaseIds: [] });
  });

  it.each([
    { source: 'paycheck', periodId: null },
    { source: 'savings', goalId: null },
    { source: 'savings', goalId: 'goal', sourceKind: 'linkedOpening' },
    { source: 'savings', goalId: 'goal', sourceKind: 'linkedPlan', savingsLinkId: 'link' },
    { source: 'savings', goalId: 'goal', sourceKind: 'linkedDeposit', savingsLinkId: 'link' },
  ])('rejects an incomplete funding source %j', (source) => {
    expect(
      ENTITY_SCHEMAS.miniBudgetFunding.safeParse({
        ...meta,
        allowanceId: 'mini',
        amountCents: 100,
        ...source,
      }).success,
    ).toBe(false);
  });

  it('accepts opening funding without a source record and preserves an unlinked interval', () => {
    expect(
      ENTITY_SCHEMAS.miniBudgetFunding.safeParse({
        ...meta,
        allowanceId: 'mini',
        amountCents: 100,
        source: 'savings',
        goalId: 'goal',
        sourceKind: 'linkedOpening',
        savingsLinkId: 'link',
      }).success,
    ).toBe(true);
    expect(
      ENTITY_SCHEMAS.miniBudgetSavingsLinks.parse({
        ...meta,
        allowanceId: 'mini',
        goalId: 'goal',
        linkedDate: '2026-12-01',
        unlinkedDate: '2026-12-10',
      }),
    ).toMatchObject({
      preservedPurchaseIds: [],
      openingFundingId: null,
      unlinkedDate: '2026-12-10',
    });
  });

  it.each([
    { amountCents: 200 },
    {
      sources: [
        { fundingId: 'fund', cents: 50 },
        { fundingId: 'fund', cents: 50 },
      ],
    },
    { periodId: null },
    { destination: 'savings', goalId: null },
    { sources: [{ fundingId: 'fund', cents: 0 }] },
  ])('rejects release amounts or destinations that do not balance %j', (change) => {
    expect(
      ENTITY_SCHEMAS.miniBudgetReleases.safeParse({
        ...meta,
        allowanceId: 'mini',
        date: '2026-12-01',
        amountCents: 100,
        destination: 'paycheck',
        periodId: 'p',
        sources: [{ fundingId: 'fund', cents: 100 }],
        ...change,
      }).success,
    ).toBe(false);
  });
});
