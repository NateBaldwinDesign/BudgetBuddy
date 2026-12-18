import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { SavingsGoal } from '../../data/schemas';
import { useSavingsGoalsStore } from '../../data/stores/entityStores';
import { GoalDetailPage } from './GoalDetailPage';

const goal = (extra: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: 'trip',
  name: 'Beach trip',
  balanceCents: 100000,
  targetCents: 500000,
  targetDate: '2027-03-12',
  regularAmountCents: 50000,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  ...extra,
});

const renderWith = (row: SavingsGoal | null) => {
  useSavingsGoalsStore.setState({ status: 'ready', byId: row ? { trip: row } : {} });
  const { hook } = memoryLocation({ path: '/savings/trip' });
  return render(
    <Router hook={hook}>
      <GoalDetailPage params={{ id: 'trip' }} />
    </Router>,
  );
};

describe('GoalDetailPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T10:00:00'));
  });
  afterEach(() => vi.useRealTimers());

  it('shows where the goal stands and when it’ll be reached', () => {
    renderWith(goal());
    expect(screen.getByRole('heading', { level: 1, name: 'Beach trip' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Savings' })).toHaveAttribute('href', '/savings');
    expect(screen.getByText('$4,000.00')).toBeInTheDocument();
    expect(screen.getByText('Apr 23, 2027')).toBeInTheDocument();
    expect(screen.getByText('at $500.00 each paycheck')).toBeInTheDocument();
  });

  it('says what to save to reach the target date, and that the current amount falls short', () => {
    renderWith(goal());
    expect(screen.getByText('$800.00')).toBeInTheDocument();
    expect(screen.getByText('each paycheck to reach it by Mar 12, 2027')).toBeInTheDocument();
    expect(screen.getByText(/\$500.00 each paycheck won’t get there in time/)).toBeInTheDocument();
  });

  it('says when the regular amount is enough', () => {
    renderWith(goal({ targetDate: '2027-12-31' }));
    expect(screen.getByText(/You’re on pace/)).toBeInTheDocument();
  });

  it('celebrates a reached goal', () => {
    renderWith(goal({ balanceCents: 500000 }));
    expect(screen.getByText('Goal reached')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Savings over time' })).toBeNull();
  });

  it('shows what’s saved, what’s left, and the goal', () => {
    renderWith(goal());
    const cardFor = (label: string) => screen.getByText(label, { selector: '.stat-card__label' });
    expect(cardFor('Saved').parentElement).toHaveTextContent('$1,000.00');
    expect(cardFor('Left to go').parentElement).toHaveTextContent('$4,000.00');
    expect(cardFor('Goal').parentElement).toHaveTextContent('$5,000.00');
  });

  it('lets you try amounts to see when you’d reach the goal', () => {
    renderWith(goal());
    expect(screen.getByRole('heading', { name: 'Savings over time' })).toBeInTheDocument();
    expect(screen.getByLabelText('Try an amount')).toBeInTheDocument();
  });

  it('invites a target when there is none', () => {
    renderWith(goal({ targetCents: null }));
    expect(screen.getByText(/Add a target/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Savings over time' })).toBeNull();
  });

  it('says when the goal is gone', () => {
    renderWith(null);
    expect(screen.getByRole('heading', { name: 'Goal not found' })).toBeInTheDocument();
  });
});
