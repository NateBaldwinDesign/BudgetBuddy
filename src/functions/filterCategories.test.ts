import { describe, expect, it } from 'vitest';
import { filterCategories, isCategoryListNarrowed, NO_CATEGORY_FILTERS } from './filterCategories';

const categories = [
  { id: 'food', name: 'Groceries', flexible: false },
  { id: 'fun', name: 'Fun money', flexible: true },
  { id: 'gas', name: 'Gas', flexible: false },
];
const usual = new Map([['food', 40000]]);
const run = (filters: Partial<typeof NO_CATEGORY_FILTERS>) =>
  filterCategories(categories, { ...NO_CATEGORY_FILTERS, ...filters }, usual).map((row) => row.id);

describe('filterCategories', () => {
  it('searches by name', () => {
    expect(run({ search: 'gro' })).toEqual(['food']);
  });

  it('narrows to categories with or without a usual amount', () => {
    expect(run({ usualAmount: 'set' })).toEqual(['food']);
    expect(run({ usualAmount: 'notSet' })).toEqual(['fun', 'gas']);
    expect(run({ usualAmount: 'notSet', search: 'money' })).toEqual(['fun']);
  });

  it('narrows to flexible or must-have categories', () => {
    expect(run({ flexibility: 'flexible' })).toEqual(['fun']);
    expect(run({ flexibility: 'mustHave', usualAmount: 'notSet' })).toEqual(['gas']);
  });

  it('knows when the list is narrowed', () => {
    expect(isCategoryListNarrowed(NO_CATEGORY_FILTERS)).toBe(false);
    expect(isCategoryListNarrowed({ ...NO_CATEGORY_FILTERS, usualAmount: 'set' })).toBe(true);
    expect(isCategoryListNarrowed({ ...NO_CATEGORY_FILTERS, flexibility: 'flexible' })).toBe(true);
  });
});
