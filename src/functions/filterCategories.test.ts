import { describe, expect, it } from 'vitest';
import { filterCategories, isCategoryListNarrowed, NO_CATEGORY_FILTERS } from './filterCategories';

const categories = [
  { id: 'food', name: 'Groceries' },
  { id: 'fun', name: 'Fun money' },
  { id: 'gas', name: 'Gas' },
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

  it('knows when the list is narrowed', () => {
    expect(isCategoryListNarrowed(NO_CATEGORY_FILTERS)).toBe(false);
    expect(isCategoryListNarrowed({ search: '', usualAmount: 'set' })).toBe(true);
  });
});
