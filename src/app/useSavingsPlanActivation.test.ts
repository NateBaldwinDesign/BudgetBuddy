import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
  usePayPeriodsStore,
} from '../data/stores/entityStores';
import { useSyncStatusStore } from '../data/sync/syncStatusStore';
import { useSavingsPlanActivation } from './useSavingsPlanActivation';

const actions = vi.hoisted(() => ({ ensureSavingsPlans: vi.fn() }));
vi.mock('../data/stores/savingsActions', () => actions);
beforeEach(() => {
  actions.ensureSavingsPlans.mockReset().mockResolvedValue(undefined);
  useSavingsPlansStore.setState({ status: 'ready' });
  useSavingsGoalsStore.setState({ status: 'ready' });
  useSavingsActivityStore.setState({ status: 'ready' });
  usePayPeriodsStore.setState({ status: 'ready' });
  useSyncStatusStore.setState({ lastSyncedAt: null });
});
describe('savings-plan activation', () => {
  it('waits for loaded data and the first sync before creating reservations online', async () => {
    renderHook(() => useSavingsPlanActivation(true));
    expect(actions.ensureSavingsPlans).not.toHaveBeenCalled();
    act(() => useSyncStatusStore.setState({ lastSyncedAt: '2026-12-01T00:00:00Z' }));
    await waitFor(() => expect(actions.ensureSavingsPlans).toHaveBeenCalledTimes(1));
  });
  it('can activate loaded local data offline and exposes failures for retry', async () => {
    actions.ensureSavingsPlans.mockRejectedValueOnce(new Error('Storage full'));
    const { result } = renderHook(() => useSavingsPlanActivation(false));
    await waitFor(() => expect(result.current.error).toContain('Storage full'));
    await act(() => result.current.retry());
    expect(result.current.error).toBeNull();
    expect(actions.ensureSavingsPlans).toHaveBeenCalledTimes(2);
  });
});
