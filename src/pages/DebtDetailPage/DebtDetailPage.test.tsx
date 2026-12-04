import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { useDebtsStore } from '../../data/stores/entityStores';
import { DebtDetailPage } from './DebtDetailPage';

const renderAt = (id: string) => {
  const { hook } = memoryLocation({ path: `/debts/${id}` });
  return render(
    <Router hook={hook}>
      <DebtDetailPage params={{ id }} />
    </Router>,
  );
};

describe('DebtDetailPage', () => {
  beforeEach(() => {
    useDebtsStore.setState({
      status: 'ready',
      byId: {
        card: {
          id: 'card',
          name: 'Chase Freedom',
          balanceCents: 645_823,
          aprPercent: 26.74,
          plannedPaymentCents: 10_000,
          minimumPaymentCents: 10_000,
          schedule: { kind: 'monthlyOnDay', day: 15 },
          deleted: false,
        } as never,
      },
    });
  });

  it('shows the debt with a way back to Debts', () => {
    renderAt('card');
    expect(screen.getByRole('heading', { level: 1, name: 'Chase Freedom' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Debts/ })).toHaveAttribute('href', '/debts');
    expect(screen.getByText('$6,458.23')).toBeInTheDocument();
    expect(screen.getByText('26.74%')).toBeInTheDocument();
  });

  it('says when the debt can’t be found', () => {
    renderAt('gone');
    expect(screen.getByRole('heading', { name: 'Debt not found' })).toBeInTheDocument();
  });

  it('waits while debts are loading', () => {
    useDebtsStore.setState({ status: 'loading', byId: {} });
    renderAt('card');
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });
});
