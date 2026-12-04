import { describe, expect, it } from 'vitest';
import {
  filterAllowances,
  isAllowanceListNarrowed,
  NO_ALLOWANCE_FILTERS,
} from './filterAllowances';

const allowances = [
  { id: 'food', name: 'Groceries', flexible: false, categoryId: null },
  { id: 'fun', name: 'Fun money', flexible: true, categoryId: null },
  { id: 'gas', name: 'Gas', flexible: false, categoryId: 'car' },
];
const usual = new Map([['food', 40000]]);
const categoryNameById = { car: 'Car costs' };
const run = (filters: Partial<typeof NO_ALLOWANCE_FILTERS>) =>
  filterAllowances(
    allowances,
    { ...NO_ALLOWANCE_FILTERS, ...filters },
    usual,
    categoryNameById,
  ).map((row) => row.id);

describe('filterAllowances', () => {
  it('searches by name', () => {
    expect(run({ search: 'gro' })).toEqual(['food']);
  });

  it('also searches by category name', () => {
    expect(run({ search: 'car' })).toEqual(['gas']);
  });

  it('narrows to allowances with or without a usual amount', () => {
    expect(run({ usualAmount: 'set' })).toEqual(['food']);
    expect(run({ usualAmount: 'notSet' })).toEqual(['fun', 'gas']);
    expect(run({ usualAmount: 'notSet', search: 'money' })).toEqual(['fun']);
  });

  it('narrows to flexible or must-have allowances', () => {
    expect(run({ flexibility: 'flexible' })).toEqual(['fun']);
    expect(run({ flexibility: 'mustHave', usualAmount: 'notSet' })).toEqual(['gas']);
  });

  it('knows when the list is narrowed', () => {
    expect(isAllowanceListNarrowed(NO_ALLOWANCE_FILTERS)).toBe(false);
    expect(isAllowanceListNarrowed({ ...NO_ALLOWANCE_FILTERS, usualAmount: 'set' })).toBe(true);
    expect(isAllowanceListNarrowed({ ...NO_ALLOWANCE_FILTERS, flexibility: 'flexible' })).toBe(
      true,
    );
  });
});
