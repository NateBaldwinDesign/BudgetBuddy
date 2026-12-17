import { afterEach, expect, it } from 'vitest';
import { AllowanceSchema, PayPeriodSchema, SpendingLimitSchema } from '../schemas';
import { BudgetDatabase } from '../storage/database';
import {
  previewAllowanceFundingMove,
  applyAllowanceFundingMove,
} from '../stores/allowanceFundingActions';
import { refreshAllowanceFundingConflicts } from './allowanceFundingConflicts';
import { resolveConflict } from './resolveConflict';

const database = new BudgetDatabase(`funding-conflicts-${crypto.randomUUID()}`);
afterEach(async () => {
  await database.delete();
});
it('detects competing command rows and saves a revalidated explicit resolution, not a timestamp winner', async () => {
  const metadata = { updatedAt: '2027-01-01T00:00:00.000Z', updatedBy: '' };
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
  await database.settings.put({
    ...metadata,
    id: 'budgetStartDate',
    value: '2027-01-01',
    deleted: false,
  });
  await database.payPeriods.bulkPut(
    [
      { id: 'first', startDate: '2027-01-15', endDate: '2027-01-28' },
      { id: 'second', startDate: '2027-01-29', endDate: '2027-02-11' },
    ].map((row) => PayPeriodSchema.parse({ ...metadata, ...row })),
  );
  const options = { database, today: '2027-01-15' };
  const preview = await previewAllowanceFundingMove(
    { allowanceIds: ['food'], destinationPeriodId: 'first', scope: 'future' },
    options,
  );
  await applyAllowanceFundingMove(preview, options);
  const first = (await database.allowanceFundingChanges.toArray())[0];
  if (!first) throw new Error('Expected saved command');
  await database.allowanceFundingChanges.put({
    ...first,
    id: 'another-device',
    updatedAt: '2027-01-02T00:00:00.000Z',
    proposal: { ...first.proposal, scope: 'once' },
  });
  await refreshAllowanceFundingConflicts(database);
  const conflicts = await database.conflicts.toArray();
  expect(conflicts).toHaveLength(1);
  expect(conflicts[0]?.field).toBe('fundingProposal');
  const conflict = conflicts[0];
  if (!conflict) throw new Error('Expected funding conflict');
  await resolveConflict(conflict, 'mine', { database, now: new Date('2027-01-15T12:00:00.000Z') });
  expect(await database.conflicts.count()).toBe(0);
  const commands = await database.allowanceFundingChanges.toArray();
  expect(commands).toHaveLength(3);
  expect(commands.find((row) => row.proposal.resolves.length > 0)?.proposal.resolves).toHaveLength(
    2,
  );
});
