import { describe, expect, it } from 'vitest';
import { splitCents } from './splitCents';

describe('splitCents', () => {
  it.each([
    [10000, [1, 1], [5000, 5000]],
    [10000, [1, 3], [2500, 7500]],
    [100, [1, 1, 1], [34, 33, 33]],
    [1000, [0, 0, 0, 0], [250, 250, 250, 250]],
    [1001, [2000, 0, 2000], [501, 0, 500]],
    [0, [5, 5], [0, 0]],
    [500, [], []],
  ])('splits %i by %j → %j', (total, weights, expected) => {
    const result = splitCents(total, weights);
    expect(result).toEqual(expected);
    if (weights.length > 0) expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(total);
  });

  it('always adds up exactly, even with awkward weights', () => {
    const result = splitCents(99999, [7, 13, 17, 19, 23]);
    expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(99999);
  });
});
