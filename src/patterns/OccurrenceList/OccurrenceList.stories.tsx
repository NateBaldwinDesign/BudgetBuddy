import type { Meta, StoryObj } from '@storybook/react-vite';
import type { BillOccurrence } from '../../data/schemas';
import { OccurrenceList } from './OccurrenceList';

const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  id,
  itemId: id,
  itemKind: 'bill',
  name: id,
  categoryId: 'cat-misc',
  dueDate: '2026-12-15',
  originalDueDate: '2026-12-15',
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

const meta = {
  title: 'Patterns/OccurrenceList',
  component: OccurrenceList,
  args: {
    periods: [{ id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' }],
    today: '2026-12-12',
    occurrences: [
      occurrence('Water', { dueDate: '2026-12-08', originalDueDate: '2026-12-08' }),
      occurrence('Internet', { plannedAmountCents: 7500 }),
      occurrence('Trash', { isPaid: true, paidDate: '2026-12-11', paidBy: 'nate@example.com' }),
    ],
  },
} satisfies Meta<typeof OccurrenceList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Mixed: Story = {};
export const OneItem: Story = { args: { occurrences: [occurrence('Internet', {})] } };
