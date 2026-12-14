import { describe, expect, it } from 'vitest';
import { centsToPercent, percentToCents } from './percentOfTotal';

describe('percent of a total', () => {
  it.each([
    [25, 100000, 25000],
    [33.3, 10000, 3330],
    [12.345, 100, 12],
    [10, 0, 0],
  ])('%f%% of %i → %i cents', (percent, total, cents) => {
    expect(percentToCents(percent, total)).toBe(cents);
  });

  it.each([
    [25000, 100000, 25],
    [3333, 10000, 33.3],
    [500, 0, 0],
  ])('%i of %i → %f%%', (cents, total, percent) => {
    expect(centsToPercent(cents, total)).toBe(percent);
  });
});
