import { describe, expect, it } from 'vitest';
import { suggestFlexibleTrims } from './suggestFlexibleTrims';

describe('suggestFlexibleTrims', () => {
  it('suggests nothing when the paycheck covers everything', () => {
    expect(suggestFlexibleTrims(0, new Map([['fun', 20000]]))).toBeNull();
  });

  it('trims each flexible allowance by the same share to cover the shortfall', () => {
    const result = suggestFlexibleTrims(
      15000,
      new Map([
        ['fun', 20000],
        ['gifts', 10000],
      ]),
    );
    expect(result).toEqual({
      amounts: new Map([
        ['fun', 10000],
        ['gifts', 5000],
      ]),
      trimmedCents: 15000,
      stillShortCents: 0,
    });
  });

  it('never trims more than needed, rounding to whole cents', () => {
    const result = suggestFlexibleTrims(
      100,
      new Map([
        ['a', 300],
        ['b', 300],
        ['c', 300],
      ]),
    );
    expect(result?.trimmedCents).toBe(100);
    expect([...(result?.amounts.values() ?? [])].reduce((sum, value) => sum + value, 0)).toBe(800);
  });

  it('brings flexible allowances to zero and says how much is still short', () => {
    expect(suggestFlexibleTrims(50000, new Map([['fun', 20000]]))).toEqual({
      amounts: new Map([['fun', 0]]),
      trimmedCents: 20000,
      stillShortCents: 30000,
    });
  });

  it('has nothing to trim when there are no flexible allowances', () => {
    expect(suggestFlexibleTrims(5000, new Map())).toEqual({
      amounts: new Map(),
      trimmedCents: 0,
      stillShortCents: 5000,
    });
  });
});
