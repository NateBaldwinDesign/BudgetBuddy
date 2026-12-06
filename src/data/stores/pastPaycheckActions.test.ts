import { beforeEach, describe, expect, it } from 'vitest';
import legacyNovember from '../../../tests/fixtures/legacy-period.csv?raw';
import legacyOctober from '../../../tests/fixtures/legacy-period-unlabeled.csv?raw';
import { PAID_BY_UNDONE } from '../../functions/listAutoPayDue';
import { parseLegacyPeriodCsv } from '../../functions/parseLegacyPeriodCsv';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { listPeriods } from './listPeriods';
import { importPastPaychecks, listPastPaycheckChoices } from './pastPaycheckActions';
import { fillUpcoming } from './payPeriodActions';

const TODAY = '2026-12-04';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const november = parseLegacyPeriodCsv(legacyNovember, TODAY);
const october = parseLegacyPeriodCsv(legacyOctober, TODAY);
const choices = () => {
  const [november20, , october23] = listPastPaycheckChoices(3, TODAY);
  if (!november20 || !october23) throw new Error('missing paychecks');
  return [
    { period: november20, tab: november },
    { period: october23, tab: october },
  ];
};

const occurrencesIn = (periodId: string) =>
  useBillOccurrencesStore
    .getState()
    .list()
    .filter((occurrence) => occurrence.periodId === periodId && !occurrence.deleted);

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSpendingLimitsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useCategoriesStore.setState({
    byId: {
      'c-faith': { ...meta, id: 'c-faith', name: 'faith', archived: false },
    },
  });
  useMoneyLocationsStore.setState({
    byId: {
      now: {
        ...meta,
        id: 'now',
        nickname: 'Checking',
        balanceCents: 99,
        periodId: null,
        countsTowardBudget: true,
      },
    },
  });
  useIncomeSourcesStore.setState({
    byId: {
      pay: {
        ...meta,
        id: 'pay',
        name: 'Paycheck',
        source: 'paycheck',
        amountCents: 320000,
        schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
        endDate: null,
        notes: '',
        active: true,
      },
    },
  });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
});

describe('listPastPaycheckChoices', () => {
  it('offers the paychecks before the earliest one, newest first', () => {
    expect(listPastPaycheckChoices(2, TODAY).map((period) => period.id)).toEqual([
      'pay-2026-11-20',
      'pay-2026-11-06',
    ]);
  });

  it('keeps offering past paychecks that already exist', async () => {
    await importPastPaychecks(choices(), TODAY);
    expect(listPastPaycheckChoices(1, TODAY).map((period) => period.id)).toEqual([
      'pay-2026-11-20',
      'pay-2026-11-06',
      'pay-2026-10-23',
      'pay-2026-10-09',
    ]);
  });
});

describe('importPastPaychecks', () => {
  it('adds the past paychecks, including any in between, and reports counts', async () => {
    const summary = await importPastPaychecks(choices(), TODAY);
    expect(summary).toEqual({ paychecks: 2, bills: 10 + 2, planned: 2 + 2 });
    const ids = listPeriods().map((period) => period.id);
    expect(ids.slice(0, 4)).toEqual([
      'pay-2026-10-23',
      'pay-2026-11-06',
      'pay-2026-11-20',
      'pay-2026-12-04',
    ]);
  });

  it('fills in each past paycheck’s income from setup, as already received', async () => {
    await importPastPaychecks(choices(), TODAY);
    const past = useIncomeEntriesStore
      .getState()
      .list()
      .filter((entry) => entry.date < TODAY);
    expect(past.map((entry) => entry.periodId).sort()).toEqual([
      'pay-2026-10-23',
      'pay-2026-11-06',
      'pay-2026-11-20',
    ]);
    expect(past.every((entry) => entry.isReceived && entry.actualCents === 320000)).toBe(true);
  });

  it('keeps each bill in its paycheck with the paid status from the sheet', async () => {
    await importPastPaychecks(choices(), TODAY);
    const bills = occurrencesIn('pay-2026-11-20');
    const church = bills.find((bill) => bill.name === 'Church');
    expect(church).toMatchObject({
      isPaid: true,
      dueDate: '2026-11-20',
      paidDate: '2026-11-20',
      actualAmountCents: 20000,
      locked: true,
      categoryId: 'c-faith',
    });
    const internet = bills.find((bill) => bill.name === 'Local Internet');
    expect(internet).toMatchObject({ isPaid: false, paidBy: PAID_BY_UNDONE });
    expect(bills.find((bill) => bill.name === 'Small Fee')?.dueDate).toBe('2026-12-05');
  });

  it('remembers auto-pay on hidden items that never fill future paychecks', async () => {
    await importPastPaychecks(choices(), TODAY);
    const internet = occurrencesIn('pay-2026-11-20').find((bill) => bill.name === 'Local Internet');
    const item = useBillsStore.getState().byId[internet?.itemId ?? ''];
    expect(item).toMatchObject({ autoPay: true, active: false, type: 'bill' });
    expect(item?.id.startsWith('hist-')).toBe(true);
    await fillUpcoming(TODAY);
    expect(occurrencesIn('pay-2026-12-04')).toEqual([]);
  });

  it('saves planned items, everyday spending, and that paycheck’s balances', async () => {
    await importPastPaychecks(choices(), TODAY);
    const planned = occurrencesIn('pay-2026-10-23').filter(
      (bill) => useBillsStore.getState().byId[bill.itemId]?.type === 'plannedExpense',
    );
    expect(planned.map((bill) => [bill.name, bill.isPaid])).toEqual([
      ['Feed Store', true],
      ['Date night', false],
    ]);
    const limits = useSpendingLimitsStore
      .getState()
      .list()
      .filter((limit) => limit.periodId === 'pay-2026-10-23');
    expect(limits.map((limit) => limit.amountCents).sort()).toEqual([100000, 25000, 50000]);
    const locations = useMoneyLocationsStore.getState().list();
    expect(
      locations
        .filter((location) => location.periodId === 'pay-2026-11-20')
        .map((location) => [location.nickname, location.balanceCents]),
    ).toEqual([
      ['Checking', 250000],
      ['Savings', 30025],
      ['Venmo', 0],
    ]);
    expect(locations.find((location) => location.id === 'now')?.balanceCents).toBe(99);
  });

  it('updates instead of duplicating when run again', async () => {
    await importPastPaychecks(choices(), TODAY);
    const counts = () => [
      useBillOccurrencesStore
        .getState()
        .list()
        .filter((row) => !row.deleted).length,
      useMoneyLocationsStore
        .getState()
        .list()
        .filter((row) => !row.deleted).length,
      useCategoriesStore.getState().list().length,
      useIncomeEntriesStore.getState().list().length,
    ];
    const before = counts();
    await importPastPaychecks(choices(), TODAY);
    expect(counts()).toEqual(before);

    const shorter = { ...october, planned: october.planned.slice(0, 1), locations: [] };
    await importPastPaychecks(
      [{ period: choices()[1]?.period ?? { id: '', startDate: '', endDate: '' }, tab: shorter }],
      TODAY,
    );
    expect(occurrencesIn('pay-2026-10-23')).toHaveLength(2 + 1);
    expect(
      useMoneyLocationsStore
        .getState()
        .list()
        .filter((row) => !row.deleted && row.periodId === 'pay-2026-10-23'),
    ).toEqual([]);
  });
});
