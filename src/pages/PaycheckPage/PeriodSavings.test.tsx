import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavingsGoal } from '../../data/schemas';
import {
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import { PeriodSavings } from './PeriodSavings';

const actions = vi.hoisted(() => ({ markGoalSaved: vi.fn(), markGoalUnsaved: vi.fn() }));
vi.mock('../../data/stores/savingsActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const goal = (id: string, extra: Partial<SavingsGoal> = {}): SavingsGoal => ({
  ...meta,
  id,
  name: id,
  balanceCents: 0,
  targetCents: null,
  targetDate: null,
  regularAmountCents: 20000,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  ...extra,
});

describe('PeriodSavings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePayPeriodsStore.setState({
      status: 'ready',
      byId: {
        p1: { ...meta, id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17', notes: '' },
      },
    } as never);
    useSavingsGoalsStore.setState({
      status: 'ready',
      byId: { Trip: goal('Trip'), Car: goal('Car', { regularAmountCents: 0 }) },
    });
    useSavingsActivityStore.setState({ status: 'ready', byId: {} });
  });

  it('lists goals with a regular amount and checks them off as saved', async () => {
    render(<PeriodSavings periodId="p1" today="2026-12-12" />);
    expect(screen.getByRole('heading', { name: 'Savings' })).toBeInTheDocument();
    expect(screen.queryByText('Car')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Trip saved' }));
    expect(actions.markGoalSaved).toHaveBeenCalledWith({
      goalId: 'Trip',
      periodId: 'p1',
      amountCents: 20000,
      date: '2026-12-12',
    });
  });

  it('unchecks a saved goal', async () => {
    useSavingsActivityStore.setState({
      status: 'ready',
      byId: {
        goal_Trip_p1: {
          ...meta,
          id: 'goal_Trip_p1',
          goalId: 'Trip',
          date: '2026-12-10',
          amountCents: 20000,
          periodId: 'p1',
          note: 'Saved from paycheck',
        },
      },
    } as never);
    render(<PeriodSavings periodId="p1" today="2026-12-12" />);
    const toggle = screen.getByRole('checkbox', { name: 'Mark Trip saved' });
    expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    expect(actions.markGoalUnsaved).toHaveBeenCalledWith('Trip', 'p1');
  });

  it('shows nothing when no goal has a regular amount', () => {
    useSavingsGoalsStore.setState({ status: 'ready', byId: {} });
    const { container } = render(<PeriodSavings periodId="p1" today="2026-12-12" />);
    expect(container).toBeEmptyDOMElement();
  });
});
