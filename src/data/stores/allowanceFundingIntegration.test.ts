import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AllowanceFundingChangeSchema,
  AllowanceSchema,
  PayPeriodSchema,
  PurchaseSchema,
  SpendingLimitSchema,
} from '../schemas';
import {
  ENTITY_STORES,
  useAllowanceFundingChangesStore,
  useAllowancesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
  useSettingsStore,
} from './entityStores';
import { getPeriodTotals } from './usePeriodTotals';
import { getCarryovers, calculateLeftover } from './carryoverActions';
import { getMonthlyPlan } from './monthlyPlan';
import { summarizeLimits } from '../../functions/summarizeLimits';
import { getDatabase } from '../storage/database';
import { savePurchase, saveSpendingLimit } from './spendingActions';

const metadata = { updatedAt: '2027-01-01T00:00:00.000Z', updatedBy: '', deleted: false };
function clearStores() {
  const stores: { setState: (state: { byId: Record<string, never>; status: 'ready' }) => void }[] =
    Object.values(ENTITY_STORES);
  for (const store of stores) store.setState({ byId: {}, status: 'ready' });
}
const periods = [
  { id: 'dec-first', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'dec-second', startDate: '2026-12-18', endDate: '2027-01-14' },
  { id: 'jan-first', startDate: '2027-01-15', endDate: '2027-01-28' },
  { id: 'jan-second', startDate: '2027-01-29', endDate: '2027-02-11' },
  { id: 'feb-first', startDate: '2027-02-12', endDate: '2027-02-25' },
  { id: 'feb-second', startDate: '2027-02-26', endDate: '2027-03-11' },
].map((row) => PayPeriodSchema.parse({ ...metadata, ...row }));
const allowance = AllowanceSchema.parse({
  ...metadata,
  id: 'food',
  name: 'Groceries',
  frequency: 'month',
  monthPaycheck: 'second',
});
const limit = SpendingLimitSchema.parse({
  ...metadata,
  id: 'limit_food_all',
  allowanceId: 'food',
  amountCents: 100000,
});
const command = AllowanceFundingChangeSchema.parse({
  ...metadata,
  id: 'move',
  proposal: {
    destinationPeriodId: 'jan-first',
    effectiveDate: '2027-01-15',
    scope: 'future',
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
});
beforeEach(async () => {
  clearStores();
  useAllowancesStore.setState({ byId: { food: allowance } });
  useSpendingLimitsStore.setState({ byId: { [limit.id]: limit } });
  usePayPeriodsStore.setState({ byId: Object.fromEntries(periods.map((row) => [row.id, row])) });
  useSettingsStore.setState({
    byId: { budgetStartDate: { ...metadata, id: 'budgetStartDate', value: '2026-12-04' } },
  });
  await getDatabase().allowances.put(allowance);
  await getDatabase().spendingLimits.put(limit);
  await getDatabase().payPeriods.bulkPut(periods);
  await getDatabase().settings.put({ ...metadata, id: 'budgetStartDate', value: '2026-12-04' });
});
afterEach(async () => {
  await Promise.all(Object.keys(ENTITY_STORES).map((name) => getDatabase().table(name).clear()));
  await getDatabase().outbox.clear();
  clearStores();
});
describe('one shared funding calculation', () => {
  it('keeps December components and carryover unchanged and updates both January deductions', () => {
    const before = getPeriodTotals('dec-second', '2027-01-15');
    const oldCarryover = getCarryovers('2027-01-15')['jan-first'];
    useAllowanceFundingChangesStore.setState({ byId: { move: command } });
    expect(getPeriodTotals('dec-second', '2027-01-15')).toEqual(before);
    expect(getCarryovers('2027-01-15')['jan-first']).toEqual(oldCarryover);
    expect(getPeriodTotals('jan-first', '2027-01-15').allowancesCents).toBe(100000);
    expect(getPeriodTotals('jan-second', '2027-01-15').allowancesCents).toBe(0);
  });
  it('retains active funding when its paycheck ends, then frees only unused cash at renewal', () => {
    useAllowanceFundingChangesStore.setState({ byId: { move: command } });
    const purchase = PurchaseSchema.parse({
      ...metadata,
      id: 'spent',
      allowanceId: 'food',
      periodId: 'jan-first',
      date: '2027-01-20',
      amountCents: 20000,
    });
    usePurchasesStore.setState({ byId: { spent: purchase } });
    // What Jan first showed on its last day: -$1,000 carried in plus its own -$1,000.
    expect(getPeriodTotals('jan-first', '2027-01-28').leftInPaycheckCents).toBe(-200000);
    expect(getCarryovers('2027-02-01')['jan-second']?.cents).toBe(-200000);
    expect(getPeriodTotals('feb-first', '2027-02-01').releasedReserveCents).toBe(80000);
    expect(getPeriodTotals('feb-first', '2027-02-01').allowancesCents).toBe(100000);
    expect(calculateLeftover('jan-first', '2027-02-01')).toBe(-200000);
  });
  it('shows funding cards on the destination rather than the original chosen paycheck', () => {
    useAllowanceFundingChangesStore.setState({ byId: { move: command } });
    const input = {
      allowances: [allowance],
      limits: [limit],
      purchases: [],
      plan: getMonthlyPlan(),
    };
    expect(summarizeLimits({ ...input, periodId: 'jan-first' })[0]?.fundingNote).toContain(
      'Jan 15',
    );
    expect(summarizeLimits({ ...input, periodId: 'jan-second' })).toEqual([]);
  });
  it('anchors new purchase coverage and keeps it stable on nonfinancial edits', async () => {
    await getDatabase().allowanceFundingChanges.put(command);
    useAllowanceFundingChangesStore.setState({ byId: { move: command } });
    expect(
      await savePurchase({
        id: 'new',
        date: '2027-01-20',
        amountCents: 120000,
        allowanceId: 'food',
        note: '',
      }),
    ).toBeNull();
    const purchase = await getDatabase().purchases.get('new');
    expect(purchase?.allowanceCoverage).toMatchObject({
      coveredCents: 100000,
      directCents: 20000,
      windowId: 'food_2027-01',
    });
    expect(
      await savePurchase({
        id: 'new',
        date: '2027-01-20',
        amountCents: 120000,
        allowanceId: 'food',
        note: 'Updated merchant',
      }),
    ).toBeNull();
    expect((await getDatabase().purchases.get('new'))?.allowanceCoverage).toEqual(
      purchase?.allowanceCoverage,
    );
  });
  it('uses an explicit amount override without returning consumed funding to an earlier paycheck', async () => {
    await getDatabase().allowanceFundingChanges.put(command);
    useAllowanceFundingChangesStore.setState({ byId: { move: command } });
    await saveSpendingLimit('food', 'jan-first', 90000);
    expect(getPeriodTotals('jan-first', '2027-01-15').allowancesCents).toBe(90000);
    expect(getPeriodTotals('dec-second', '2027-01-15').allowancesCents).toBe(100000);
  });
});
