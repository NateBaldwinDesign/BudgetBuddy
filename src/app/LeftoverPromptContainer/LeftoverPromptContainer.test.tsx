import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IncomeEntrySchema } from '../../data/schemas';
import {
  useIncomeEntriesStore,
  usePayPeriodsStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import {
  clearRequestedPeriod,
  peekRequestedPeriod,
  peekRequestedReview,
} from '../../data/stores/requestedPeriod';
import { useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { LeftoverPromptContainer } from './LeftoverPromptContainer';

const actions = vi.hoisted(() => ({
  calculateLeftover: vi.fn(() => 21200),
  decideLeftover: vi.fn(),
}));
vi.mock('../../data/stores/leftoverActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const period = (id: string, startDate: string, endDate: string) => ({
  ...meta,
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open' as const,
});

/** Lets the lazily loaded prompt finish loading, so a hidden prompt is truly hidden. */
const renderAndSettle = async () => {
  render(<LeftoverPromptContainer />);
  await act(() => import('../../views/LeftoverPrompt/LeftoverPrompt'));
};

describe('LeftoverPromptContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T10:00:00'));
    useSavingsGoalsStore.setState({
      byId: {
        g: {
          ...meta,
          id: 'g',
          name: 'Rainy day',
          balanceCents: 0,
          targetCents: null,
          targetDate: null,
          regularAmountCents: 0,
          frequency: 'paycheck',
          monthPaycheck: 'split',
        },
      },
    });
    useSyncStatusStore.setState({
      lastSyncedAt: '2026-12-20T09:00:00.000Z',
      needsFreshSync: false,
    });
    usePayPeriodsStore.setState({
      byId: {
        a: period('a', '2026-12-04', '2026-12-17'),
        b: period('b', '2026-12-18', '2026-12-31'),
      },
    });
  });

  it('asks about the period that just ended and saves our choice', async () => {
    await renderAndSettle();
    expect(
      await screen.findByRole('dialog', { name: 'Dec 4 – Dec 17 is done' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(actions.decideLeftover).toHaveBeenCalledWith('a', { choice: 'rolled' });
  });

  it('stays hidden when the other phone already decided', async () => {
    usePayPeriodsStore.setState((state) => ({
      byId: {
        ...state.byId,
        a: { ...period('a', '2026-12-04', '2026-12-17'), leftoverChoice: 'left' },
      },
    }));
    await renderAndSettle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pauses other closing prompts while reviewing unfinished items', async () => {
    useIncomeEntriesStore.setState({
      byId: {
        pending: IncomeEntrySchema.parse({
          ...meta,
          id: 'pending',
          name: 'Refund',
          date: '2026-12-10',
          periodId: 'a',
          source: 'other',
          expectedCents: 11200,
          actualCents: null,
          isReceived: false,
        }),
      },
    });
    usePayPeriodsStore.setState((state) => ({
      byId: { ...state.byId, earlier: period('earlier', '2026-11-20', '2026-12-03') },
    }));
    // The oldest decision has a task too, so Review is available there first.
    useIncomeEntriesStore.setState((state) => ({
      byId: {
        ...state.byId,
        oldest: {
          ...IncomeEntrySchema.parse(state.byId.pending),
          id: 'oldest',
          date: '2026-11-25',
          periodId: 'earlier',
        },
      },
    }));
    await renderAndSettle();
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('#/paycheck');
    expect(peekRequestedPeriod()).toBe('earlier');
    expect(peekRequestedReview()).toBe(true);
    expect(actions.decideLeftover).not.toHaveBeenCalled();
    clearRequestedPeriod();
    window.location.hash = '';
  });

  it('waits to catch up from Google after the app returns from the background', async () => {
    useSyncStatusStore.setState({ needsFreshSync: true });
    await renderAndSettle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits for the first sync before asking', async () => {
    useSyncStatusStore.setState({ lastSyncedAt: null });
    await renderAndSettle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits until next time when we close it', async () => {
    render(<LeftoverPromptContainer />);
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(actions.decideLeftover).not.toHaveBeenCalled();
  });
});
