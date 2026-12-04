import { describe, expect, it } from 'vitest';
import type { Schedule } from '../data/schemas';
import {
  filterScheduledItems,
  isNarrowed,
  NO_SCHEDULED_ITEM_FILTERS,
  type ScheduledItemFilters,
} from './filterScheduledItems';

const monthly: Schedule = { kind: 'monthlyOnDay', day: 1 };
const yearly: Schedule = { kind: 'everyFewMonths', months: 12, startDate: '2026-03-01' };
const rows = [
  {
    name: 'Rent',
    categoryId: 'housing',
    autoPay: false,
    schedule: monthly,
    notes: '',
    type: 'bill',
  },
  {
    name: 'Car insurance',
    categoryId: 'car',
    autoPay: true,
    schedule: yearly,
    notes: '',
    type: 'bill',
  },
  {
    name: 'New tires',
    categoryId: 'car',
    autoPay: false,
    schedule: monthly,
    notes: 'Costco',
    type: 'plannedExpense',
  },
] as const;
const names: Record<string, string> = { housing: 'Housing', car: 'Car' };
const run = (filters: Partial<ScheduledItemFilters>) =>
  filterScheduledItems(
    rows,
    { ...NO_SCHEDULED_ITEM_FILTERS, ...filters },
    (row) => row.type,
    (id) => names[id],
  ).map((row) => row.name);

describe('filterScheduledItems', () => {
  it('shows everything with no filters', () => {
    expect(run({})).toEqual(['Rent', 'Car insurance', 'New tires']);
  });

  it('searches the name, category name, and notes', () => {
    expect(run({ search: 'housing' })).toEqual(['Rent']);
    expect(run({ search: 'costco' })).toEqual(['New tires']);
  });

  it('narrows by type, category, pay method, and how often together', () => {
    expect(run({ kind: 'plannedExpense' })).toEqual(['New tires']);
    expect(run({ categoryId: 'car' })).toEqual(['Car insurance', 'New tires']);
    expect(run({ payMethod: 'autoPay' })).toEqual(['Car insurance']);
    expect(run({ payMethod: 'manualPay', frequency: 'monthly' })).toEqual(['Rent', 'New tires']);
    expect(run({ categoryId: 'car', frequency: 'everyFewMonths' })).toEqual(['Car insurance']);
  });
});

describe('isNarrowed', () => {
  it('is false for no filters or a blank search, true otherwise', () => {
    expect(isNarrowed(NO_SCHEDULED_ITEM_FILTERS)).toBe(false);
    expect(isNarrowed({ ...NO_SCHEDULED_ITEM_FILTERS, search: '  ' })).toBe(false);
    expect(isNarrowed({ ...NO_SCHEDULED_ITEM_FILTERS, kind: 'debt' })).toBe(true);
  });
});
