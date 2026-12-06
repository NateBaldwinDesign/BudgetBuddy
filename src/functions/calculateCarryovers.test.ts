import { describe, expect, it } from 'vitest';
import { calculateCarryovers, type CarryoverPeriod } from './calculateCarryovers';

const period = (id: string, overrides: Partial<CarryoverPeriod> = {}): CarryoverPeriod => ({
  id,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  ...overrides,
});

const leftBefore: Record<string, number> = { a: 10000, b: 5000, c: -2000 };
const calculate = (periods: CarryoverPeriod[], legacy: string[] = []) =>
  calculateCarryovers(periods, (item) => leftBefore[item.id] ?? 0, new Set(legacy));

describe('calculateCarryovers', () => {
  it('starts at $0 and carries each paycheck’s leftover into the next one', () => {
    expect(calculate([period('a'), period('b'), period('c')])).toEqual({
      a: { cents: 0, calculatedCents: 0, isCorrected: false },
      b: { cents: 10000, calculatedCents: 10000, isCorrected: false },
      c: { cents: 15000, calculatedCents: 15000, isCorrected: false },
    });
  });

  it('uses a corrected amount, and later paychecks build on it', () => {
    const result = calculate([period('a'), period('b', { carryoverCents: 700 }), period('c')]);
    expect(result.b).toEqual({ cents: 700, calculatedCents: 10000, isCorrected: true });
    expect(result.c?.cents).toBe(5700);
  });

  it('uses the amount we chose to roll over', () => {
    const result = calculate([
      period('a', { leftoverChoice: 'rolled', leftoverAmountCents: 8000 }),
      period('b'),
    ]);
    expect(result.b?.cents).toBe(8000);
  });

  it('carries nothing when the leftover was saved or left alone', () => {
    const result = calculate([
      period('a', { leftoverChoice: 'saved', leftoverAmountCents: 10000 }),
      period('b', { leftoverChoice: 'left', leftoverAmountCents: 5000 }),
      period('c'),
    ]);
    expect(result.b?.cents).toBe(0);
    expect(result.c?.cents).toBe(0);
  });

  it('carries nothing into a paycheck that already has an old “Left over” income entry', () => {
    const result = calculate(
      [period('a', { leftoverChoice: 'rolled', leftoverAmountCents: 10000 }), period('b')],
      ['b'],
    );
    expect(result.b?.cents).toBe(0);
  });
});
