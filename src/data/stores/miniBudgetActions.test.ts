import { beforeEach, describe, expect, it } from 'vitest';
import { getDatabase } from '../storage/database';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from './entityStores';
import {
  addMiniBudgetGroup,
  addMiniBudgetLine,
  createMiniBudget,
  duplicateMiniBudget,
  removeMiniBudgetFunding,
  removeMiniBudgetGroup,
  removeMiniBudgetLine,
  setPaycheckFunding,
  setSavingsFunding,
  saveMiniBudgetLine,
  setPlannedAmounts,
} from './miniBudgetActions';

const line = (id: string) => useMiniBudgetLinesStore.getState().byId[id];

beforeEach(() => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  useAllowancesStore.setState({ byId: {} });
  useMiniBudgetGroupsStore.setState({ byId: {} });
  useMiniBudgetLinesStore.setState({ byId: {} });
  usePurchasesStore.setState({ byId: {} });
  useMiniBudgetFundingStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({ byId: {} });
});

const newBudget = () =>
  createMiniBudget({ name: 'Christmas', startDate: '2026-12-01', endDate: '2026-12-24' });

describe('paycheck transfer tracking', () => {
  it.each(['transferred', 'planned'] as const)(
    'keeps known moved money reserved when a %s entry is revised below it',
    async (status) => {
      const id = await newBudget();
      const fundingId = await setPaycheckFunding(id, 'p1', 12000, 'transferred');
      if (status === 'planned') await setPaycheckFunding(id, 'p1', 14000, 'planned');
      const previous = useMiniBudgetFundingStore.getState().byId[fundingId];
      const database = getDatabase();
      const outbox = await database.outbox.toArray();

      await expect(setPaycheckFunding(id, 'p1', 10000, 'planned')).rejects.toThrow(
        'Keep at least the amount already moved, or choose Transferred to correct the recorded total.',
      );
      expect(useMiniBudgetFundingStore.getState().byId[fundingId]).toEqual(previous);
      expect(await database.miniBudgetFunding.get(fundingId)).toEqual(previous);
      expect(await database.outbox.toArray()).toEqual(outbox);

      await setPaycheckFunding(id, 'p1', 12000, 'planned');
      expect(useMiniBudgetFundingStore.getState().byId[fundingId]).toMatchObject({
        amountCents: 12000,
        transferStatus: 'planned',
        transferredCents: 12000,
      });
      await setPaycheckFunding(id, 'p1', 10000, 'transferred');
      expect(useMiniBudgetFundingStore.getState().byId[fundingId]).toMatchObject({
        amountCents: 10000,
        transferStatus: 'transferred',
        transferredCents: 10000,
      });
    },
  );

  it('defaults new money to planned and preserves an explicitly completed status on unchanged edits', async () => {
    const id = await newBudget();
    const fundingId = await setPaycheckFunding(id, 'p1', 2000);
    expect(useMiniBudgetFundingStore.getState().byId[fundingId]?.transferStatus).toBe('planned');
    await setPaycheckFunding(id, 'p1', 2000, 'transferred');
    await setPaycheckFunding(id, 'p1', 2000);
    expect(useMiniBudgetFundingStore.getState().byId[fundingId]?.transferStatus).toBe(
      'transferred',
    );
    await expect(setPaycheckFunding(id, 'p1', 3000)).rejects.toThrow(/transfer status/i);
    await setPaycheckFunding(id, 'p1', 3000, 'planned');
    expect(useMiniBudgetFundingStore.getState().byId[fundingId]).toMatchObject({
      amountCents: 3000,
      transferStatus: 'planned',
      transferredCents: 2000,
    });
    expect(useSavingsActivityStore.getState().list()).toEqual([]);
  });
});

const addPurchase = (id: string, miniBudgetLineId: string | null, allowanceId: string) =>
  usePurchasesStore.getState().save({
    id,
    date: '2026-12-05',
    amountCents: 1000,
    allowanceId,
    periodId: 'p1',
    miniBudgetLineId,
  });

describe('mini budgets', () => {
  it('duplicates the plan into a new mini budget, without its money or purchases', async () => {
    const id = await newBudget();
    const kids = await addMiniBudgetGroup(id, 'Kids');
    await addMiniBudgetLine(id, kids, 'Ava', 2000);
    await addMiniBudgetLine(id, kids, 'Ben', 3000);
    const removed = await addMiniBudgetLine(id, kids, 'Old', 500);
    await removeMiniBudgetLine(removed);
    const original = useAllowancesStore.getState().byId[id];
    if (original) await useAllowancesStore.getState().save({ ...original, otherMoneyCents: 9000 });
    await setPaycheckFunding(id, 'p1', 5000);
    await addPurchase('buy', null, id);

    const copyId = await duplicateMiniBudget(id, {
      name: 'Christmas 2027',
      startDate: '2027-12-01',
      endDate: '2027-12-24',
    });

    expect(copyId).not.toBe(id);
    expect(useAllowancesStore.getState().byId[copyId]).toMatchObject({
      name: 'Christmas 2027',
      kind: 'miniBudget',
      startDate: '2027-12-01',
      endDate: '2027-12-24',
      otherMoneyCents: 0,
    });
    const copyGroups = useMiniBudgetGroupsStore
      .getState()
      .list()
      .filter((group) => group.allowanceId === copyId);
    expect(copyGroups.map((group) => group.name)).toEqual(['Kids']);
    const copyLines = useMiniBudgetLinesStore
      .getState()
      .list()
      .filter((row) => row.allowanceId === copyId && !row.deleted)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    expect(copyLines.map((row) => [row.name, row.plannedCents, row.groupId])).toEqual([
      ['Ava', 2000, copyGroups[0]?.id],
      ['Ben', 3000, copyGroups[0]?.id],
    ]);
    const copyFunding = useMiniBudgetFundingStore
      .getState()
      .list()
      .filter((row) => row.allowanceId === copyId);
    expect(copyFunding).toEqual([]);
  });

  it('creates a mini budget allowance with its spending window', async () => {
    const id = await newBudget();
    expect(useAllowancesStore.getState().byId[id]).toMatchObject({
      name: 'Christmas',
      kind: 'miniBudget',
      startDate: '2026-12-01',
      endDate: '2026-12-24',
      flexible: false,
    });
  });

  it('adds groups and lines in order', async () => {
    const id = await newBudget();
    const kids = await addMiniBudgetGroup(id, "Kids' shopping");
    const parents = await addMiniBudgetGroup(id, 'Parents to kids');
    const ava = await addMiniBudgetLine(id, kids, 'Ava → Mom');
    const ben = await addMiniBudgetLine(id, kids, 'Ben → Mom', 1500);
    const groups = useMiniBudgetGroupsStore.getState().byId;
    expect(groups[kids]?.sortOrder).toBeLessThan(groups[parents]?.sortOrder ?? 0);
    expect(line(ava)).toMatchObject({ allowanceId: id, groupId: kids, plannedCents: 0 });
    expect(line(ben)?.plannedCents).toBe(1500);
    expect(line(ava)?.sortOrder).toBeLessThan(line(ben)?.sortOrder ?? 0);
  });

  it('renames a line and changes its planned amount', async () => {
    const id = await newBudget();
    const lineId = await addMiniBudgetLine(id, await addMiniBudgetGroup(id, 'Kids'), 'Ava');
    await saveMiniBudgetLine(lineId, { name: 'Ava → Dad', plannedCents: 2000 });
    expect(line(lineId)).toMatchObject({ name: 'Ava → Dad', plannedCents: 2000 });
  });

  it('sets many planned amounts at once and returns the old ones for Undo', async () => {
    const id = await newBudget();
    const group = await addMiniBudgetGroup(id, 'Kids');
    const a = await addMiniBudgetLine(id, group, 'A', 1000);
    const b = await addMiniBudgetLine(id, group, 'B', 3000);
    const previous = await setPlannedAmounts(
      new Map([
        [a, 2000],
        [b, 2000],
      ]),
    );
    expect([line(a)?.plannedCents, line(b)?.plannedCents]).toEqual([2000, 2000]);
    await setPlannedAmounts(previous);
    expect([line(a)?.plannedCents, line(b)?.plannedCents]).toEqual([1000, 3000]);
  });

  it('removing a line moves its purchases to "Not planned yet"', async () => {
    const id = await newBudget();
    const lineId = await addMiniBudgetLine(id, await addMiniBudgetGroup(id, 'Kids'), 'Ava');
    await addPurchase('p-1', lineId, id);
    await removeMiniBudgetLine(lineId);
    expect(line(lineId)?.deleted).toBe(true);
    expect(usePurchasesStore.getState().byId['p-1']).toMatchObject({
      allowanceId: id,
      miniBudgetLineId: null,
    });
  });

  it('removing a group removes its lines and moves their purchases', async () => {
    const id = await newBudget();
    const kids = await addMiniBudgetGroup(id, 'Kids');
    const other = await addMiniBudgetGroup(id, 'Parents');
    const ava = await addMiniBudgetLine(id, kids, 'Ava');
    const mom = await addMiniBudgetLine(id, other, 'Mom');
    await addPurchase('p-1', ava, id);
    await addPurchase('p-2', mom, id);
    await removeMiniBudgetGroup(kids);
    expect(useMiniBudgetGroupsStore.getState().byId[kids]?.deleted).toBe(true);
    expect(line(ava)?.deleted).toBe(true);
    expect(line(mom)?.deleted).toBe(false);
    expect(usePurchasesStore.getState().byId['p-1']?.miniBudgetLineId).toBeNull();
    expect(usePurchasesStore.getState().byId['p-2']?.miniBudgetLineId).toBe(mom);
  });
});

describe('mini budget money in', () => {
  const funding = (id: string) => useMiniBudgetFundingStore.getState().byId[id];
  const goal = () => useSavingsGoalsStore.getState().byId.g1;
  const addGoal = () =>
    useSavingsGoalsStore.getState().save({ id: 'g1', name: 'Christmas fund', balanceCents: 50000 });

  it('sets money from a paycheck, and setting it again changes the amount', async () => {
    const id = await newBudget();
    const fundingId = await setPaycheckFunding(id, 'p1', 20000);
    expect(funding(fundingId)).toMatchObject({
      allowanceId: id,
      source: 'paycheck',
      periodId: 'p1',
      goalId: null,
      amountCents: 20000,
    });
    expect(await setPaycheckFunding(id, 'p1', 25000)).toBe(fundingId);
    expect(funding(fundingId)?.amountCents).toBe(25000);
  });

  it('pulls money from savings as a withdrawal, lowering the goal balance', async () => {
    const id = await newBudget();
    await addGoal();
    const fundingId = (await setSavingsFunding(id, 'g1', 30000, '2026-12-01')) ?? '';
    expect(funding(fundingId)).toMatchObject({
      source: 'savings',
      goalId: 'g1',
      amountCents: 30000,
    });
    expect(useSavingsActivityStore.getState().byId[fundingId]).toMatchObject({
      goalId: 'g1',
      amountCents: -30000,
      date: '2026-12-01',
      note: 'For Christmas',
      periodId: null,
    });
    expect(goal()?.balanceCents).toBe(20000);
  });

  it('changing a savings pull moves the goal balance by the difference only', async () => {
    const id = await newBudget();
    await addGoal();
    await setSavingsFunding(id, 'g1', 30000, '2026-12-01');
    await setSavingsFunding(id, 'g1', 10000, '2026-12-02');
    expect(goal()?.balanceCents).toBe(40000);
  });

  it('removing a savings pull puts the money back in the goal', async () => {
    const id = await newBudget();
    await addGoal();
    const fundingId = (await setSavingsFunding(id, 'g1', 30000, '2026-12-01')) ?? '';
    await removeMiniBudgetFunding(fundingId);
    expect(funding(fundingId)?.deleted).toBe(true);
    expect(useSavingsActivityStore.getState().byId[fundingId]?.deleted).toBe(true);
    expect(goal()?.balanceCents).toBe(50000);
  });

  it('removes paycheck money without touching savings', async () => {
    const id = await newBudget();
    await addGoal();
    const fundingId = await setPaycheckFunding(id, 'p1', 20000);
    await removeMiniBudgetFunding(fundingId);
    expect(funding(fundingId)?.deleted).toBe(true);
    expect(goal()?.balanceCents).toBe(50000);
  });

  it('pulls nothing from a goal that does not exist', async () => {
    const id = await newBudget();
    const fundingId = await setSavingsFunding(id, 'missing', 30000, '2026-12-01');
    expect(fundingId).toBeNull();
    expect(Object.keys(useMiniBudgetFundingStore.getState().byId)).toHaveLength(0);
  });
});
