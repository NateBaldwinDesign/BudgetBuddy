import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../schemas';
import { useSettingsStore } from './entityStores';
import { getMonthlyPlan, useMonthlyPlan } from './monthlyPlan';

const anchor = (value: string, deleted = false) => ({
  id: 'anchorPayday',
  value,
  deleted,
  schemaVersion: SCHEMA_VERSION,
  updatedAt: '2026-01-01T00:00:00.000Z',
  updatedBy: 'test@example.com',
});

describe('monthly plan tracking boundary', () => {
  beforeEach(() => {
    useSettingsStore.setState({ byId: {} });
  });

  it('uses the first payday saved by setup, not the default payday', () => {
    useSettingsStore.setState({ byId: { anchorPayday: anchor('2026-01-02') } });
    expect(getMonthlyPlan().trackingStartDate).toBe('2026-01-02');
  });

  it.each([undefined, anchor('not a date'), anchor('2026-02-30'), anchor('2026-01-02', true)])(
    'does not invent a boundary from a missing or unusable setting',
    (setting) => {
      useSettingsStore.setState({ byId: setting ? { anchorPayday: setting } : {} });
      expect(getMonthlyPlan().trackingStartDate).toBeUndefined();
    },
  );

  it('updates the subscribed plan when the saved boundary changes', () => {
    const { result } = renderHook(() => useMonthlyPlan());
    expect(result.current.trackingStartDate).toBeUndefined();
    act(() => {
      useSettingsStore.setState({ byId: { anchorPayday: anchor('2026-01-02') } });
    });
    expect(result.current.trackingStartDate).toBe('2026-01-02');
    act(() => {
      useSettingsStore.setState({ byId: {} });
    });
    expect(result.current.trackingStartDate).toBeUndefined();
  });

  it('prefers the explicit budget start date over the legacy anchor for both APIs', () => {
    useSettingsStore.setState({
      byId: {
        anchorPayday: anchor('2025-12-19'),
        budgetStartDate: { ...anchor('2026-01-02'), id: 'budgetStartDate' },
      },
    });
    const { result } = renderHook(() => useMonthlyPlan());
    expect(getMonthlyPlan().trackingStartDate).toBe('2026-01-02');
    expect(result.current.trackingStartDate).toBe('2026-01-02');
    act(() => {
      useSettingsStore.setState({
        byId: {
          anchorPayday: anchor('2025-12-19'),
          budgetStartDate: { ...anchor('2026-01-16'), id: 'budgetStartDate' },
        },
      });
    });
    expect(result.current.trackingStartDate).toBe('2026-01-16');
  });

  it.each([anchor('not a date'), anchor('2026-02-30'), anchor('2026-01-02', true)])(
    'does not silently substitute the legacy anchor for an unusable explicit choice',
    (setting) => {
      useSettingsStore.setState({
        byId: {
          anchorPayday: anchor('2025-12-19'),
          budgetStartDate: { ...setting, id: 'budgetStartDate' },
        },
      });
      expect(getMonthlyPlan().trackingStartDate).toBeUndefined();
    },
  );
});
