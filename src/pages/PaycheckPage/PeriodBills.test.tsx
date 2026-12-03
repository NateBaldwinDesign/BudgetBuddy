import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import { useBillOccurrencesStore, useBillsStore } from '../../data/stores/entityStores';
import { PeriodBills } from './PeriodBills';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  ...meta,
  id,
  itemId: 'net',
  itemKind: 'bill',
  name: 'Internet',
  categoryId: 'cat-internet',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'p1',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  notes: '',
  ...extra,
});

describe('PeriodBills', () => {
  beforeEach(() => {
    useBillsStore.setState({ byId: {} });
    useBillOccurrencesStore.setState({
      byId: {
        a: occurrence('a', {}),
        b: occurrence('b', { name: 'Trash', dueDate: '2026-12-15', plannedAmountCents: 3000 }),
        c: occurrence('c', { name: 'Phone', periodId: 'p2' }),
      },
    });
  });

  it('lists only this pay period’s bills with their total', () => {
    render(<PeriodBills periodId="p1" today="2026-12-12" />);
    expect(screen.getByText('$105.00')).toBeInTheDocument();
    expect(screen.getByText('Internet')).toBeInTheDocument();
    expect(screen.getByText('Trash')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).not.toBeInTheDocument();
  });

  it('flags unpaid bills past their due date as overdue', () => {
    render(<PeriodBills periodId="p1" today="2026-12-12" />);
    expect(screen.getAllByText('Overdue')).toHaveLength(1);
  });

  it('shows an empty message when nothing is due', () => {
    render(<PeriodBills periodId="p3" today="2026-12-12" />);
    expect(screen.getByText('No bills in this pay period')).toBeInTheDocument();
  });
});
