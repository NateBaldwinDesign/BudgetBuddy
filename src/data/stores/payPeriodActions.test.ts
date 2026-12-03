import { beforeEach, describe, expect, it } from 'vitest';
import type { IncomeSource } from '../schemas';
import {
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import {
  addOneOffIncome,
  editIncomePayment,
  applyPayCalendarDates,
  fillUpcoming,
  movePaycheck,
  removeIncomeSource,
  saveIncomeSource,
} from './payPeriodActions';

const TODAY = '2026-12-05';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const paycheck: IncomeSource = {
  ...meta,
  id: 'pay',
  name: 'Paycheck',
  source: 'paycheck',
  amountCents: 320000,
  schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
  endDate: null,
  notes: '',
  active: true,
};

const periods = () =>
  usePayPeriodsStore
    .getState()
    .list()
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
const entries = () =>
  useIncomeEntriesStore
    .getState()
    .list()
    .sort((a, b) => a.date.localeCompare(b.date));

beforeEach(async () => {
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: { pay: paycheck } });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
});

describe('fillUpcoming', () => {
  it('fills about 6 months of pay periods with a paycheck in each', () => {
    expect(periods()).toHaveLength(14);
    expect(periods()[0]).toMatchObject({ startDate: '2026-12-04', endDate: '2026-12-17' });
    expect(entries()).toHaveLength(14);
    expect(entries()[1]).toMatchObject({ date: '2026-12-18', periodId: 'pay-2026-12-18' });
  });

  it('adds nothing new when run again', async () => {
    await fillUpcoming(TODAY);
    expect(periods()).toHaveLength(14);
    expect(entries()).toHaveLength(14);
  });
});

describe('movePaycheck', () => {
  it('moves the payday and its paycheck, without a duplicate later', async () => {
    expect(await movePaycheck('pay-2026-12-18', '2026-12-17')).toBeNull();
    expect(periods()[0]?.endDate).toBe('2026-12-16');
    expect(entries()[1]).toMatchObject({ date: '2026-12-17', periodId: 'pay-2026-12-18' });
    await fillUpcoming(TODAY);
    expect(entries()).toHaveLength(14);
  });

  it('explains a date that would overlap another payday', async () => {
    expect(await movePaycheck('pay-2026-12-18', '2027-01-01')).toBe(
      'Pick a date before the Jan 1 paycheck.',
    );
  });
});

describe('addOneOffIncome', () => {
  it('adds the money to the pay period containing its date', async () => {
    await addOneOffIncome({
      name: 'Bake sale',
      source: 'bakery',
      date: '2026-12-20',
      amountCents: 4500,
      notes: '',
    });
    expect(entries().find((entry) => entry.source === 'bakery')).toMatchObject({
      periodId: 'pay-2026-12-18',
      expectedCents: 4500,
      isReceived: true,
    });
  });
});

describe('applyPayCalendarDates', () => {
  it('replaces future paydays and moves the paychecks to match', async () => {
    await applyPayCalendarDates(['2026-12-17', '2026-12-31'], TODAY);
    const starts = periods().map((period) => period.startDate);
    expect(starts.slice(0, 4)).toEqual(['2026-12-04', '2026-12-17', '2026-12-31', '2027-01-14']);
    const paycheckDates = entries().map((entry) => entry.date);
    expect(paycheckDates.slice(0, 3)).toEqual(['2026-12-04', '2026-12-17', '2026-12-31']);
    expect(paycheckDates).not.toContain('2026-12-18');
  });
});

describe('saveIncomeSource', () => {
  it('adds a new source and its payments', async () => {
    await saveIncomeSource(
      {
        ...paycheck,
        id: 'market',
        name: 'Market',
        source: 'market',
        amountCents: 5000,
        schedule: { kind: 'monthlyOnDay', day: 12 },
      },
      TODAY,
    );
    expect(entries().filter((entry) => entry.sourceId === 'market')[0]).toMatchObject({
      date: '2026-12-12',
      periodId: 'pay-2026-12-04',
    });
  });

  it('updates future paychecks for a raise', async () => {
    await saveIncomeSource({ ...paycheck, amountCents: 350000 }, TODAY);
    const amounts = entries().map((entry) => entry.expectedCents);
    expect(amounts[0]).toBe(320000);
    expect(amounts.slice(1).every((cents) => cents === 350000)).toBe(true);
  });
});

describe('removeIncomeSource', () => {
  it('removes the source and its future payments', async () => {
    await removeIncomeSource('pay', TODAY);
    expect(useIncomeSourcesStore.getState().list()).toEqual([]);
    expect(entries().map((entry) => entry.date)).toEqual(['2026-12-04']);
  });
});

describe('editIncomePayment', () => {
  it('changes one payment and files it in the right period', async () => {
    const id = entries()[2]?.id ?? '';
    expect(
      await editIncomePayment(id, { date: '2027-01-01', amountCents: 300000, isReceived: true }),
    ).toBeNull();
    expect(useIncomeEntriesStore.getState().byId[id]).toMatchObject({
      expectedCents: 320000,
      actualCents: 300000,
      isReceived: true,
      periodId: 'pay-2027-01-01',
    });
  });

  it('moves the payday when the paycheck date changes', async () => {
    const id = entries()[1]?.id ?? '';
    expect(
      await editIncomePayment(id, { date: '2026-12-17', amountCents: 320000, isReceived: false }),
    ).toBeNull();
    expect(periods()[1]?.startDate).toBe('2026-12-17');
    expect(periods()[0]?.endDate).toBe('2026-12-16');
  });

  it('explains a paycheck date that overlaps another payday', async () => {
    const id = entries()[1]?.id ?? '';
    expect(
      await editIncomePayment(id, { date: '2027-01-02', amountCents: 1, isReceived: false }),
    ).toBe('Pick a date before the Jan 1 paycheck.');
  });
});
