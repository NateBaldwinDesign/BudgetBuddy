import { beforeEach, describe, expect, it } from 'vitest';
import {
  useAllowancesStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
} from './entityStores';
import {
  addMiniBudgetGroup,
  addMiniBudgetLine,
  createMiniBudget,
  removeMiniBudgetGroup,
  removeMiniBudgetLine,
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
});

const newBudget = () =>
  createMiniBudget({ name: 'Christmas', startDate: '2026-12-01', endDate: '2026-12-24' });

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
