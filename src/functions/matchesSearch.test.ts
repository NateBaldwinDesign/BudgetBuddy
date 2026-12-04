import { describe, expect, it } from 'vitest';
import { matchesSearch } from './matchesSearch';

describe('matchesSearch', () => {
  it('matches everything when the search is empty or only spaces', () => {
    expect(matchesSearch('', ['Rent'])).toBe(true);
    expect(matchesSearch('   ', ['Rent'])).toBe(true);
  });

  it('ignores capitals and accents', () => {
    expect(matchesSearch('CAFE', ['Café Bustelo'])).toBe(true);
    expect(matchesSearch('café', ['Cafe run'])).toBe(true);
  });

  it('needs every word, in any of the texts and in any order', () => {
    expect(matchesSearch('water city', ['City of Austin', 'Water'])).toBe(true);
    expect(matchesSearch('water gas', ['City of Austin', 'Water'])).toBe(false);
  });

  it('skips missing texts', () => {
    expect(matchesSearch('rent', [undefined, 'Rent'])).toBe(true);
    expect(matchesSearch('rent', [undefined])).toBe(false);
  });
});
