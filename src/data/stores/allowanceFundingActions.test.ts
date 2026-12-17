import { afterEach, describe, expect, it } from 'vitest';
import { AllowanceSchema, PayPeriodSchema, SpendingLimitSchema } from '../schemas';
import { BudgetDatabase } from '../storage/database';
import { applyAllowanceFundingMove, previewAllowanceFundingMove } from './allowanceFundingActions';

const databases: BudgetDatabase[] = [];
const metadata = { updatedAt: '2027-01-01T00:00:00.000Z', updatedBy: '', deleted: false };
async function setup() {
  const database = new BudgetDatabase(`funding-${crypto.randomUUID()}`);
  databases.push(database);
  await database.allowances.put(
    AllowanceSchema.parse({
      ...metadata,
      id: 'food',
      name: 'Groceries',
      frequency: 'month',
      monthPaycheck: 'second',
    }),
  );
  await database.spendingLimits.put(
    SpendingLimitSchema.parse({
      ...metadata,
      id: 'limit',
      allowanceId: 'food',
      amountCents: 100000,
    }),
  );
  await database.settings.put({ ...metadata, id: 'budgetStartDate', value: '2027-01-01' });
  await database.payPeriods.bulkPut(
    [
      { id: 'first', startDate: '2027-01-15', endDate: '2027-01-28' },
      { id: 'second', startDate: '2027-01-29', endDate: '2027-02-11' },
      { id: 'next-first', startDate: '2027-02-12', endDate: '2027-02-25' },
      { id: 'next-second', startDate: '2027-02-26', endDate: '2027-03-11' },
    ].map((period) => PayPeriodSchema.parse({ ...metadata, ...period })),
  );
  return { database, today: '2027-01-15' };
}
afterEach(async () => {
  for (const database of databases.splice(0)) await database.delete();
});
const request = { allowanceIds: ['food'], destinationPeriodId: 'first', scope: 'once' as const };

describe('allowance funding move transactions', () => {
  it('previews without writes, then saves one complete command and outbox record', async () => {
    const options = await setup();
    const preview = await previewAllowanceFundingMove(request, options);
    expect(preview.proposal.entries[0]?.movableCents).toBe(100000);
    expect(await options.database.outbox.count()).toBe(0);
    await applyAllowanceFundingMove(preview, options);
    expect(await options.database.allowanceFundingChanges.count()).toBe(1);
    expect(await options.database.outbox.count()).toBe(1);
    expect((await options.database.allowances.get('food'))?.monthPaycheck).toBe('second');
    await applyAllowanceFundingMove(preview, options);
    expect(await options.database.outbox.count()).toBe(1);
  });
  it('rejects a stale preview without changing funding', async () => {
    const options = await setup();
    const preview = await previewAllowanceFundingMove(request, options);
    await options.database.spendingLimits.update('limit', { amountCents: 90000 });
    await expect(applyAllowanceFundingMove(preview, options)).rejects.toThrow(/changed/i);
    expect(await options.database.allowanceFundingChanges.count()).toBe(0);
  });
  it('blocks earlier/closed paychecks and duplicate category selections', async () => {
    const options = await setup();
    await options.database.payPeriods.update('first', { status: 'closed' });
    await expect(previewAllowanceFundingMove(request, options)).rejects.toThrow(/open/i);
    await expect(
      previewAllowanceFundingMove({ ...request, allowanceIds: ['food', 'food'] }, options),
    ).rejects.toThrow(/once/i);
  });
  it('rolls back the entire grouped command if outbox saving fails', async () => {
    const options = await setup();
    const preview = await previewAllowanceFundingMove(request, options);
    const hook = () => {
      throw new Error('Disk full');
    };
    options.database.outbox.hook('creating', hook);
    await expect(applyAllowanceFundingMove(preview, options)).rejects.toThrow('Disk full');
    expect(await options.database.allowanceFundingChanges.count()).toBe(0);
    options.database.outbox.hook('creating').unsubscribe(hook);
  });
  it('shows separate deduction and carryover effects, even when the later balance is unchanged', async () => {
    const options = await setup();
    const preview = await previewAllowanceFundingMove(request, options);
    const later = preview.impacts.find((row) => row.periodId === 'second');
    expect(later?.allowancesAfterCents).toBe(0);
    expect(later?.allowancesBeforeCents).toBe(100000);
    expect(later?.carryoverChangeCents).toBe(-100000);
    expect(later?.remainingChangeCents).toBe(0);
  });
});
