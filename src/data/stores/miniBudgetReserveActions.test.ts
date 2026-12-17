import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as plainDates from '../../functions/plainDate';
import { getDatabase } from '../storage/database';
import { ENTITY_STORES } from './entityStores';
import {
  addMiniBudgetOtherMoney,
  linkMiniBudgetSavings,
  reconcileMiniBudgetSavings,
  releaseMiniBudgetReserve,
  unlinkMiniBudgetSavings,
  setMiniBudgetFundingAvailability,
  withMiniBudgetAccounting,
  readMiniBudgetAccounting,
} from './miniBudgetReserveActions';
import { savePurchase, removePurchase, saveSplitPurchase } from './spendingActions';
import {
  saveSavingsGoal,
  saveSavingsPlan,
  addSavingsActivity,
  saveSavingsTransfer,
  removeSavingsPlan,
  markGoalUnsaved,
} from './savingsActions';
import {
  setPaycheckFunding,
  setSavingsFunding,
  removeMiniBudgetFunding,
} from './miniBudgetActions';
import { LOCAL_CHANGE_EVENT, saveEntity } from '../storage/saveEntity';

beforeEach(async () => {
  vi.spyOn(plainDates, 'todayPlainDate').mockReturnValue('2026-12-17');
  const database = getDatabase();
  for (const store of Object.values(ENTITY_STORES))
    (store.setState as (state: { byId: Record<string, never> }) => void)({ byId: {} });
  for (const table of database.tables) await table.clear();
  await ENTITY_STORES.allowances
    .getState()
    .save({ id: 'budget', name: 'Holiday', kind: 'miniBudget' });
  await ENTITY_STORES.savingsGoals
    .getState()
    .save({ id: 'goal', name: 'Holiday fund', balanceCents: 20000 });
  await ENTITY_STORES.payPeriods
    .getState()
    .save({ id: 'period', startDate: '2026-12-01', endDate: '2026-12-31' });
  await ENTITY_STORES.payPeriods
    .getState()
    .save({ id: 'future', startDate: '2027-01-01', endDate: '2027-01-31' });
});

afterEach(() => vi.restoreAllMocks());

const buy = (id: string, amountCents: number, date = '2026-12-05') =>
  savePurchase({ id, allowanceId: 'budget', amountCents, date, note: '' });
const balance = () => ENTITY_STORES.savingsGoals.getState().byId.goal?.balanceCents;

describe('mini budget reserve actions', () => {
  it('dates a new leftover plan at period end without reimbursing existing purchases', async () => {
    await ENTITY_STORES.savingsGoals.getState().save({
      id: 'goal',
      name: 'Holiday fund',
      balanceCents: 0,
    });
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('before', 5000);
    await buy('entered-early', 1000, '2026-12-31');
    await withMiniBudgetAccounting(async () => {
      await saveEntity('savingsPlans', {
        id: 'leftover_period',
        goalId: 'goal',
        periodId: 'period',
        amountCents: 10000,
        date: '2026-12-31',
        isTransferred: false,
        note: 'Saved leftover',
      });
    });
    const source = ENTITY_STORES.miniBudgetFunding.getState().list()[0];
    expect(source).toMatchObject({
      sourceKind: 'linkedPlan',
      sourceRecordId: 'leftover_period',
      availableDate: '2026-12-31',
      excludedPurchaseIds: ['before', 'entered-early'],
    });
    const accounting = await readMiniBudgetAccounting();
    expect(accounting.directByPeriod.get('period')).toBe(6000);
    expect(balance()).toBe(0);
    await buy('after', 1000, '2026-12-31');
    expect((await readMiniBudgetAccounting()).purchaseCoverage.get('after')?.directCents).toBe(0);
  });

  it('rejects future actual transfers and manual withdrawals without changing goal or outbox', async () => {
    const outbox = await getDatabase().outbox.toArray();
    expect(
      await saveSavingsPlan({
        id: 'future-plan',
        goalId: 'goal',
        periodId: 'future',
        amountCents: 1000,
        date: '2027-01-05',
        isTransferred: true,
        note: '',
      }),
    ).toMatch(/planned|future/i);
    expect(
      await saveSavingsTransfer({
        goalId: 'goal',
        amountCents: 1000,
        date: '2027-01-05',
        note: '',
      }),
    ).toMatch(/future|happens/i);
    await expect(setSavingsFunding('budget', 'goal', 1000, '2027-01-05')).rejects.toThrow(
      /future|moves/i,
    );
    expect(balance()).toBe(20000);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
  });

  it('withdraws exact actual consumption once and restores only the purchase delta', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('buy', 15000);
    expect(balance()).toBe(5000);
    const outbox = await getDatabase().outbox.toArray();
    await reconcileMiniBudgetSavings();
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(5000);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
    await buy('buy', 10000);
    expect(balance()).toBe(10000);
    await removePurchase('buy');
    expect(balance()).toBe(20000);
  });

  it('excludes existing purchases from an opening and later same-day top-up', async () => {
    await buy('before', 5000);
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-05');
    expect(balance()).toBe(20000);
    await buy('after', 5000);
    expect(balance()).toBe(15000);
    const id = await addMiniBudgetOtherMoney('budget', 5000, '2026-12-05');
    expect(ENTITY_STORES.miniBudgetFunding.getState().byId[id]?.excludedPurchaseIds).toEqual([
      'after',
      'before',
    ]);
    expect(balance()).toBe(15000);
  });

  it('preserves consumed money after unlinking and leaves future purchases unfunded', async () => {
    const linkId = await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('old', 15000);
    await buy('future', 4000, '2027-01-01');
    await unlinkMiniBudgetSavings(linkId, '2026-12-06');
    expect(balance()).toBe(5000);
    await buy('later', 4000, '2026-12-07');
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(5000);
    expect(
      ENTITY_STORES.miniBudgetSavingsLinks.getState().byId[linkId]?.preservedPurchaseIds,
    ).toEqual(['old']);
  });

  it('uses one shared plan and reconciles pending consumption when it is transferred', async () => {
    await ENTITY_STORES.savingsGoals
      .getState()
      .save({ id: 'goal', name: 'Holiday fund', balanceCents: 0 });
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await setPaycheckFunding('budget', 'period', 10000);
    await buy('buy', 4000);
    expect(balance()).toBe(0);
    const plan = ENTITY_STORES.savingsPlans.getState().list()[0];
    if (!plan) throw new Error('Expected a shared savings plan');
    await saveSavingsPlan({ ...plan, isTransferred: true });
    expect(balance()).toBe(6000);
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(6000);
    expect(
      ENTITY_STORES.miniBudgetFunding
        .getState()
        .list()
        .filter((row) => row.sourceKind === 'linkedPlan'),
    ).toHaveLength(1);
  });

  it('separates each manual savings increase into a dated lot', async () => {
    const first = await setSavingsFunding('budget', 'goal', 5000, '2026-12-01');
    await buy('before', 5000);
    const second = await setSavingsFunding('budget', 'goal', 10000, '2026-12-06');
    if (!first || !second) throw new Error('Expected dated savings lots');
    expect(second).not.toBe(first);
    expect(ENTITY_STORES.miniBudgetFunding.getState().byId[first]?.amountCents).toBe(5000);
    expect(ENTITY_STORES.miniBudgetFunding.getState().byId[second]).toMatchObject({
      amountCents: 5000,
      availableDate: '2026-12-06',
      excludedPurchaseIds: ['before'],
    });
    expect(balance()).toBe(10000);
  });

  it('blocks linked goal balance edits and over-releases without writing anything', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('buy', 15000);
    const outbox = await getDatabase().outbox.toArray();
    await expect(
      saveSavingsGoal({
        id: 'goal',
        name: 'Holiday fund',
        balanceCents: 9000,
        targetCents: null,
        targetDate: null,
      }),
    ).rejects.toThrow(/linked|dated|balance/i);
    await expect(
      releaseMiniBudgetReserve('budget', 6000, '2026-12-17', { periodId: 'period' }),
    ).rejects.toThrow(/available|reserve/i);
    expect(balance()).toBe(5000);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
  });

  it('releases actual savings once without reducing the original reservation', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('buy', 15000);
    const id = await releaseMiniBudgetReserve('budget', 5000, '2026-12-17', { periodId: 'period' });
    expect(balance()).toBe(0);
    expect(ENTITY_STORES.miniBudgetReleases.getState().byId[id]?.amountCents).toBe(5000);
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(0);
  });

  it('rolls back all rows, outbox and notifications when an accounting transaction fails', async () => {
    const before = await getDatabase().outbox.toArray();
    let notifications = 0;
    const listener = () => {
      notifications += 1;
    };
    window.addEventListener(LOCAL_CHANGE_EVENT, listener);
    try {
      await expect(
        withMiniBudgetAccounting(async () => {
          await saveEntity('savingsGoals', { id: 'goal', name: 'Changed', balanceCents: 1 });
          throw new Error('Cannot complete');
        }),
      ).rejects.toThrow('Cannot complete');
      expect(balance()).toBe(20000);
      expect((await getDatabase().savingsGoals.get('goal'))?.balanceCents).toBe(20000);
      expect(await getDatabase().outbox.toArray()).toEqual(before);
      expect(notifications).toBe(0);
    } finally {
      window.removeEventListener(LOCAL_CHANGE_EVENT, listener);
    }
  });

  it('rejects reducing or removing a consumed shared plan without changing goal or outbox', async () => {
    await ENTITY_STORES.savingsGoals
      .getState()
      .save({ id: 'goal', name: 'Holiday fund', balanceCents: 0 });
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    const sourceId = await setPaycheckFunding('budget', 'period', 10000, 'transferred');
    await buy('buy', 8000);
    const plan = ENTITY_STORES.savingsPlans.getState().list()[0];
    if (!plan) throw new Error('Expected a shared savings plan');
    const outbox = await getDatabase().outbox.toArray();
    await expect(
      saveSavingsPlan({ ...plan, amountCents: 5000, isTransferred: true }),
    ).rejects.toThrow(/spent|consumed|released/i);
    await expect(removeMiniBudgetFunding(sourceId)).rejects.toThrow(/spent|shared|released/i);
    expect(balance()).toBe(2000);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
  });

  it.each([
    ['active', 'purchase'],
    ['closed', 'purchase'],
    ['active', 'release'],
    ['closed', 'release'],
  ] as const)(
    'protects actual savings from transfer reversal or plan removal with an %s link and %s consumption',
    async (state, consumption) => {
      await ENTITY_STORES.savingsGoals.getState().save({
        id: 'goal',
        name: 'Holiday fund',
        balanceCents: 0,
      });
      const linkId = await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
      await setPaycheckFunding('budget', 'period', 10000, 'transferred');
      if (consumption === 'purchase') await buy('buy', 8000);
      else await releaseMiniBudgetReserve('budget', 8000, '2026-12-05', { periodId: 'period' });
      if (state === 'closed') await unlinkMiniBudgetSavings(linkId, '2026-12-06');
      const plan = ENTITY_STORES.savingsPlans.getState().list()[0];
      if (!plan) throw new Error('Expected a shared savings plan');
      const outbox = await getDatabase().outbox.toArray();
      const activity = await getDatabase().savingsActivity.toArray();
      await expect(
        saveSavingsPlan({
          ...plan,
          isTransferred: false,
          reverseTransfer: true,
        }),
      ).rejects.toThrow(/spent|released/i);
      await expect(markGoalUnsaved('goal', 'period')).rejects.toThrow(/spent|released/i);
      await expect(removeSavingsPlan(plan.id)).rejects.toThrow(/spent|released/i);
      expect(balance()).toBe(2000);
      expect(await getDatabase().savingsPlans.get(plan.id)).toEqual(plan);
      expect(await getDatabase().savingsActivity.toArray()).toEqual(activity);
      expect(await getDatabase().outbox.toArray()).toEqual(outbox);
    },
  );

  it.each(['active', 'closed'] as const)(
    'allows an ordinary reduction only down to consumed savings with an %s link',
    async (state) => {
      await ENTITY_STORES.savingsGoals.getState().save({
        id: 'goal',
        name: 'Holiday fund',
        balanceCents: 0,
      });
      const linkId = await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
      await setPaycheckFunding('budget', 'period', 10000, 'transferred');
      await buy('buy', 8000);
      if (state === 'closed') await unlinkMiniBudgetSavings(linkId, '2026-12-06');
      const plan = ENTITY_STORES.savingsPlans.getState().list()[0];
      if (!plan) throw new Error('Expected a shared savings plan');
      expect(await saveSavingsPlan({ ...plan, amountCents: 8000, isTransferred: true })).toBeNull();
      expect(balance()).toBe(0);
      const outbox = await getDatabase().outbox.toArray();
      await expect(
        saveSavingsPlan({ ...plan, amountCents: 7999, isTransferred: true }),
      ).rejects.toThrow(/spent|released/i);
      expect(balance()).toBe(0);
      expect(await getDatabase().outbox.toArray()).toEqual(outbox);
    },
  );

  it('keeps each additional goal deposit dated and excludes already entered purchases', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('before', 20000);
    await addSavingsActivity({
      id: 'extra',
      goalId: 'goal',
      amountCents: 5000,
      date: '2026-12-06',
      note: '',
    });
    await addSavingsActivity({
      id: 'extra',
      goalId: 'goal',
      amountCents: 5000,
      date: '2026-12-06',
      note: '',
    });
    expect(balance()).toBe(5000);
    const deposits = ENTITY_STORES.miniBudgetFunding
      .getState()
      .list()
      .filter((row) => row.sourceKind === 'linkedDeposit');
    expect(deposits).toHaveLength(1);
    expect(deposits[0]).toMatchObject({
      amountCents: 5000,
      availableDate: '2026-12-06',
      excludedPurchaseIds: ['before'],
    });
    await buy('after', 4000, '2026-12-07');
    expect(balance()).toBe(1000);
  });

  it('fulfills a shared plan by identity and keeps excess transfer money in a new dated lot', async () => {
    await ENTITY_STORES.savingsGoals
      .getState()
      .save({ id: 'goal', name: 'Holiday fund', balanceCents: 0 });
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await setPaycheckFunding('budget', 'period', 5000);
    await buy('before', 5000);
    await saveSavingsTransfer({ goalId: 'goal', amountCents: 3000, date: '2026-12-06', note: '' });
    expect(balance()).toBe(0);
    expect(ENTITY_STORES.savingsPlans.getState().list()[0]).toMatchObject({
      amountCents: 5000,
      transferredCents: 3000,
      isTransferred: false,
    });
    await saveSavingsTransfer({ goalId: 'goal', amountCents: 4000, date: '2026-12-07', note: '' });
    expect(balance()).toBe(2000);
    const deposits = ENTITY_STORES.miniBudgetFunding
      .getState()
      .list()
      .filter((row) => row.sourceKind === 'linkedDeposit');
    expect(deposits).toHaveLength(1);
    expect(deposits[0]).toMatchObject({
      amountCents: 2000,
      availableDate: '2026-12-07',
      excludedPurchaseIds: ['before'],
    });
  });

  it('records future purchases and releases without moving actual savings early', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('future', 5000, '2027-01-05');
    await releaseMiniBudgetReserve('budget', 5000, '2027-01-06', { periodId: 'future' });
    expect(balance()).toBe(20000);
    expect(ENTITY_STORES.savingsActivity.getState().list()).toEqual([]);
    vi.mocked(plainDates.todayPlainDate).mockReturnValue('2027-01-06');
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(10000);
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(10000);
  });

  it('rejects an earlier purchase change that would leave a future release unfunded', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await buy('buy', 15000);
    await releaseMiniBudgetReserve('budget', 5000, '2027-01-06', { periodId: 'future' });
    const outbox = await getDatabase().outbox.toArray();
    await expect(buy('buy', 18000)).rejects.toThrow(/release/i);
    expect(balance()).toBe(5000);
    expect(ENTITY_STORES.purchases.getState().byId.buy?.amountCents).toBe(15000);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
  });

  it('returns manual savings only to its original goal once', async () => {
    await setSavingsFunding('budget', 'goal', 10000, '2026-12-01');
    await buy('buy', 4000);
    await ENTITY_STORES.savingsGoals
      .getState()
      .save({ id: 'other-goal', name: 'Other fund', balanceCents: 0 });
    await expect(
      releaseMiniBudgetReserve('budget', 6000, '2026-12-17', { goalId: 'other-goal' }),
    ).rejects.toThrow(/reserve/i);
    await releaseMiniBudgetReserve('budget', 6000, '2026-12-17', { goalId: 'goal' });
    expect(balance()).toBe(16000);
    await reconcileMiniBudgetSavings();
    expect(balance()).toBe(16000);
  });

  it('atomically saves and removes split parts with one exact ledger delta', async () => {
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-01');
    await saveSplitPurchase({
      ids: [],
      parts: [
        { allowanceId: 'budget', amountCents: 5000 },
        { allowanceId: 'budget', amountCents: 3000 },
      ],
      date: '2026-12-05',
      merchant: '',
      note: '',
    });
    expect(balance()).toBe(12000);
    const ids = ENTITY_STORES.purchases
      .getState()
      .list()
      .map((row) => row.id);
    await saveSplitPurchase({
      ids,
      parts: [{ allowanceId: 'budget', amountCents: 6000 }],
      date: '2026-12-05',
      merchant: '',
      note: '',
    });
    expect(balance()).toBe(14000);
    const outbox = await getDatabase().outbox.toArray();
    const before = ENTITY_STORES.purchases.getState().byId;
    await expect(
      saveSplitPurchase({
        ids,
        parts: [
          { allowanceId: 'budget', amountCents: 4000 },
          { allowanceId: 'budget', amountCents: -100 },
        ],
        date: '2026-12-05',
        merchant: '',
        note: '',
      }),
    ).rejects.toThrow();
    expect(balance()).toBe(14000);
    expect(ENTITY_STORES.purchases.getState().byId).toEqual(before);
    expect(await getDatabase().outbox.toArray()).toEqual(outbox);
  });

  it('partitions existing actual plans from the uncommitted opening balance', async () => {
    await saveSavingsPlan({
      id: 'existing-plan',
      goalId: 'goal',
      periodId: 'period',
      amountCents: 6000,
      date: '2026-12-01',
      note: '',
      isTransferred: true,
    });
    await buy('before', 5000);
    await linkMiniBudgetSavings('budget', 'goal', '2026-12-05');
    const sources = ENTITY_STORES.miniBudgetFunding.getState().list();
    expect(sources.find((row) => row.sourceKind === 'linkedOpening')?.amountCents).toBe(20000);
    expect(sources.find((row) => row.sourceKind === 'linkedPlan')?.amountCents).toBe(6000);
    expect(balance()).toBe(26000);
    await buy('after', 22000, '2026-12-06');
    expect(balance()).toBe(4000);
  });

  it('repairs legacy Other Money availability without duplicating its scalar', async () => {
    await ENTITY_STORES.allowances
      .getState()
      .save({ id: 'budget', name: 'Holiday', kind: 'miniBudget', otherMoneyCents: 5000 });
    await ENTITY_STORES.purchases.getState().save({
      id: 'before',
      allowanceId: 'budget',
      amountCents: 5000,
      periodId: 'period',
      date: '2026-12-05',
    });
    await setMiniBudgetFundingAvailability('other_budget', '2026-12-05');
    expect(ENTITY_STORES.allowances.getState().byId.budget).toMatchObject({
      otherMoneyCents: 5000,
      otherMoneyAvailableDate: '2026-12-05',
      otherMoneyExcludedPurchaseIds: ['before'],
    });
    expect(ENTITY_STORES.miniBudgetFunding.getState().list()).toEqual([]);
    await buy('after', 5000, '2026-12-06');
    expect(balance()).toBe(20000);
  });
});
