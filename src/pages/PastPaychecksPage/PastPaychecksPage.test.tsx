import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import {
  useBillOccurrencesStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
} from '../../data/stores/entityStores';
import { clearRequestedPeriod, peekRequestedPeriod } from '../../data/stores/requestedPeriod';
import { PastPaychecksPage } from './PastPaychecksPage';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const period = (startDate: string, endDate: string) => ({
  ...meta,
  id: `pay-${startDate}`,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open' as const,
});
const bill = (id: string, isPaid: boolean, cents: number) => ({
  ...meta,
  id,
  itemId: 'item',
  itemKind: 'bill' as const,
  name: id,
  categoryId: 'c',
  dueDate: '2026-11-21',
  originalDueDate: '2026-11-21',
  periodId: 'pay-2026-11-20',
  plannedAmountCents: cents,
  actualAmountCents: null,
  isPaid,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
});

const renderPage = () => {
  const location = memoryLocation({ path: '/more/past-paychecks', record: true });
  render(
    <Router hook={location.hook}>
      <PastPaychecksPage />
    </Router>,
  );
  return location;
};

describe('PastPaychecksPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10));
    clearRequestedPeriod();
    usePayPeriodsStore.setState({
      byId: {
        'pay-2026-11-06': period('2026-11-06', '2026-11-19'),
        'pay-2026-11-20': period('2026-11-20', '2026-12-03'),
        'pay-2026-12-04': period('2026-12-04', '2026-12-17'),
      },
    });
    useBillOccurrencesStore.setState({
      byId: { a: bill('a', true, 2000), b: bill('b', false, 3000) },
    });
    useIncomeEntriesStore.setState({
      byId: {
        pay: {
          ...meta,
          id: 'pay',
          sourceId: null,
          source: 'paycheck',
          name: 'Paycheck',
          date: '2026-11-20',
          periodId: 'pay-2026-11-20',
          expectedCents: 320000,
          actualCents: 310000,
          isReceived: true,
          notes: '',
        },
      },
    });
  });

  it('lists paychecks that have ended, newest first, with totals', () => {
    renderPage();
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Nov 20 – Dec 3');
    expect(rows[0]).toHaveTextContent('Money in $3,100.00 · Bills $50.00 · 1 of 2 paid');
    expect(rows[1]).toHaveTextContent('Nov 6 – Nov 19');
    expect(rows[1]).toHaveTextContent('No bills');
  });

  it('opens a past paycheck on the Paycheck page', async () => {
    vi.useRealTimers();
    const location = renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Nov 20 – Dec 3/ }));
    expect(peekRequestedPeriod()).toBe('pay-2026-11-20');
    expect(location.history?.at(-1)).toBe('/paycheck');
  });

  it('links to bringing in old tabs', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Bring in old pay-period tabs' })).toHaveAttribute(
      'href',
      '/more/past-paychecks/import',
    );
  });
});
