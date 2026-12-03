import { describe, expect, it } from 'vitest';
import { mapCategoryNames } from './mapCategoryNames';

const categories = [
  { id: 'cards', name: 'Credit cards' },
  { id: 'home', name: 'Household needs' },
];

describe('mapCategoryNames', () => {
  it('matches names ignoring case and extra spaces', () => {
    expect(mapCategoryNames(['Credit Cards', ' Household  Needs '], categories)).toEqual({
      'Credit Cards': 'cards',
      ' Household  Needs ': 'home',
    });
  });

  it('leaves unknown names unmatched', () => {
    expect(mapCategoryNames(['Vehicles'], categories)).toEqual({ Vehicles: null });
  });
});
