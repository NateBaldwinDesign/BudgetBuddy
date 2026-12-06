import { beforeEach, describe, expect, it } from 'vitest';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { importFromOldSheets, type ImportChoices } from './importActions';
import { fillUpcoming } from './payPeriodActions';

const TODAY = '2026-12-05';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

const choices: ImportChoices = {
  bills: [
    {
      key: 'fiber co|internet|0',
      name: 'Fiber Co',
      categoryName: 'Internet',
      amountCents: 8000,
      amountKind: 'fixed',
      autoPay: true,
      schedule: { kind: 'monthlyOnDay', day: 10 },
    },
  ],
  limits: [{ categoryName: 'Fitness', amountCents: 5000 }],
  planned: [{ name: 'Date night', categoryName: 'Misc', amountCents: 10000 }],
  locations: [
    { nickname: 'checking', balanceCents: 250000 },
    { nickname: 'Venmo', balanceCents: 1200 },
  ],
  categoryMatches: { Internet: 'c-internet', Fitness: null, Misc: 'c-misc' },
};

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSpendingLimitsStore.setState({ byId: {} });
  useCategoriesStore.setState({
    byId: {
      'c-internet': {
        ...meta,
        id: 'c-internet',
        name: 'Internet',
        archived: false,
      },
      'c-misc': { ...meta, id: 'c-misc', name: 'Misc', archived: false },
    },
  });
  useMoneyLocationsStore.setState({
    byId: {
      loc1: {
        ...meta,
        id: 'loc1',
        nickname: 'Checking',
        balanceCents: 100,
        periodId: null,
        countsTowardBudget: true,
      },
    },
  });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
});

describe('importFromOldSheets', () => {
  it('saves everything chosen and reports counts', async () => {
    const summary = await importFromOldSheets(choices, TODAY);
    expect(summary).toEqual({ categories: 1, bills: 1, planned: 1, limits: 1, locations: 2 });

    const fitness = useCategoriesStore
      .getState()
      .list()
      .find((category) => category.name === 'Fitness');
    expect(fitness).toBeDefined();
    expect(useSpendingLimitsStore.getState().list()).toMatchObject([
      { allowanceId: fitness?.id, periodId: null, amountCents: 5000 },
    ]);
    expect(useAllowancesStore.getState().byId[fitness?.id ?? '']).toMatchObject({
      name: 'Fitness',
      categoryId: fitness?.id,
    });

    const bills = useBillsStore.getState().list();
    expect(bills).toHaveLength(2);
    expect(bills.find((bill) => bill.name === 'Fiber Co')).toMatchObject({
      type: 'bill',
      categoryId: 'c-internet',
      autoPay: true,
    });
    expect(bills.find((bill) => bill.name === 'Date night')).toMatchObject({
      type: 'plannedExpense',
      categoryId: 'c-misc',
      schedule: { kind: 'once', date: TODAY },
    });

    const occurrences = useBillOccurrencesStore.getState().list();
    expect(occurrences.some((occurrence) => occurrence.dueDate === '2026-12-10')).toBe(true);
    expect(occurrences.some((occurrence) => occurrence.dueDate === TODAY)).toBe(true);
  });

  it('updates a money location with the same nickname instead of adding another', async () => {
    await importFromOldSheets(choices, TODAY);
    const locations = useMoneyLocationsStore.getState().list();
    expect(locations).toHaveLength(2);
    expect(locations.find((location) => location.id === 'loc1')?.balanceCents).toBe(250000);
  });

  it('only creates categories that are actually used', async () => {
    const summary = await importFromOldSheets({ ...choices, limits: [] }, TODAY);
    expect(summary.categories).toBe(0);
    expect(useCategoriesStore.getState().list()).toHaveLength(2);
  });
});
