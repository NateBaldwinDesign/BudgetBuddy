import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import { useBillsStore } from '../../data/stores/entityStores';
import { OccurrenceList } from './OccurrenceList';

const actions = vi.hoisted(() => ({
  markOccurrencePaid: vi.fn(),
  markOccurrenceUnpaid: vi.fn(),
  saveOccurrenceDetails: vi.fn(),
}));
vi.mock('../../data/stores/occurrenceActions', () => actions);

const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
];
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  id,
  itemId: id,
  itemKind: 'bill',
  name: id,
  categoryId: 'cat-misc',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'p1',
  plannedAmountCents: 5000,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  notes: '',
  ...extra,
});

describe('OccurrenceList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBillsStore.setState({ byId: {} });
  });

  it('shows exactly the payments it is given, from any pay period', () => {
    render(
      <OccurrenceList
        occurrences={[
          occurrence('Water', {}),
          occurrence('Phone', { periodId: 'p2', dueDate: '2026-12-20' }),
        ]}
        periods={periods}
        today="2026-12-12"
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('marks a payment paid from its check', async () => {
    render(
      <OccurrenceList
        occurrences={[occurrence('Water', {})]}
        periods={periods}
        today="2026-12-12"
      />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Water paid' }));
    expect(actions.markOccurrencePaid).toHaveBeenCalledWith('Water');
  });
});
