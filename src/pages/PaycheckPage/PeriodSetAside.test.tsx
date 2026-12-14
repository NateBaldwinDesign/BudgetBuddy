import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { useAllowancesStore, useMiniBudgetFundingStore } from '../../data/stores/entityStores';
import { PeriodSetAside } from './PeriodSetAside';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

const renderIt = (periodId: string) => {
  const location = memoryLocation({ path: '/paycheck', record: true });
  render(
    <Router hook={location.hook}>
      <PeriodSetAside periodId={periodId} />
    </Router>,
  );
  return location;
};

describe('PeriodSetAside', () => {
  beforeEach(() => {
    useAllowancesStore.setState({
      status: 'ready',
      byId: {
        xmas: {
          ...meta,
          id: 'xmas',
          name: 'Christmas',
          kind: 'miniBudget',
          flexible: false,
          startDate: '2026-12-01',
          endDate: '2026-12-24',
        },
      },
    } as never);
    useMiniBudgetFundingStore.setState({
      status: 'ready',
      byId: {
        f1: {
          ...meta,
          id: 'f1',
          allowanceId: 'xmas',
          source: 'paycheck',
          periodId: 'p1',
          goalId: null,
          amountCents: 20000,
        },
      },
    } as never);
  });

  it('shows nothing when this paycheck sets nothing aside', () => {
    renderIt('p2');
    expect(screen.queryByRole('heading', { name: 'Set aside' })).not.toBeInTheDocument();
  });

  it('lists each mini budget this paycheck funds and opens it', async () => {
    const location = renderIt('p1');
    expect(screen.getByRole('heading', { name: 'Set aside' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Set aside for Christmas/ }));
    expect(location.history).toContain('/allowances/xmas');
  });
});
