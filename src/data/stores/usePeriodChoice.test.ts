import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PayPeriod } from '../schemas';
import { usePayPeriodsStore } from './entityStores';
import { usePeriodChoice } from './usePeriodChoice';

const period = (startDate: string, endDate: string, deleted = false): PayPeriod => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted,
  id: `pay-${startDate}`,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
});

describe('usePeriodChoice', () => {
  beforeEach(() => {
    const periods = [
      period('2026-12-18', '2026-12-31'),
      period('2026-12-04', '2026-12-17'),
      period('2027-01-01', '2027-01-14', true),
    ];
    usePayPeriodsStore.setState({ byId: Object.fromEntries(periods.map((p) => [p.id, p])) });
  });

  it('starts on the pay period that holds today, oldest periods first', () => {
    const { result } = renderHook(() => usePeriodChoice('2026-12-20'));
    expect(result.current.periods.map((p) => p.id)).toEqual(['pay-2026-12-04', 'pay-2026-12-18']);
    expect(result.current.currentId).toBe('pay-2026-12-18');
    expect(result.current.periodId).toBe('pay-2026-12-18');
  });

  it('switches to a chosen pay period', () => {
    const { result } = renderHook(() => usePeriodChoice('2026-12-20'));
    act(() => result.current.setChosenId('pay-2026-12-04'));
    expect(result.current.periodId).toBe('pay-2026-12-04');
  });

  it('falls back to the first pay period when today is outside all of them', () => {
    const { result } = renderHook(() => usePeriodChoice('2030-01-01'));
    expect(result.current.currentId).toBeUndefined();
    expect(result.current.periodId).toBe('pay-2026-12-04');
  });
});
