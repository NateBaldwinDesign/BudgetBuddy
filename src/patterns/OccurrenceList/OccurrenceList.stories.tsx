import type { Meta, StoryObj } from '@storybook/react-vite';
import type { BillOccurrence } from '../../data/schemas';
import { useAllowancesStore, useBillsStore } from '../../data/stores/entityStores';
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
  plannedPayoff: false,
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

/**
 * A planned expense (like a date night) can be turned into allowance money from its menu, which
 * asks which allowance to add it to.
 */
export const PlannedExpense: Story = {
  args: { occurrences: [occurrence('Mom & Dad date', { plannedAmountCents: 20000 })] },
  beforeEach: () => {
    useBillsStore.setState({
      byId: {
        'Mom & Dad date': {
          updatedAt: '2026-12-01T00:00:00.000Z',
          updatedBy: 'nate@example.com',
          deleted: false,
          id: 'Mom & Dad date',
          name: 'Mom & Dad date',
          type: 'plannedExpense',
          categoryId: 'cat-misc',
          amountKind: 'fixed',
          amountCents: 20000,
          autoPay: false,
          graceDays: 0,
          schedule: { kind: 'once', date: '2026-12-15' },
          endDate: null,
          notes: '',
          active: true,
          paymentUrl: '',
        },
      },
    });
    useAllowancesStore.setState({
      byId: {
        fun: {
          updatedAt: '2026-12-01T00:00:00.000Z',
          updatedBy: 'nate@example.com',
          deleted: false,
          id: 'fun',
          name: 'Fun money',
          categoryId: null,
          flexible: true,
          frequency: 'paycheck',
          monthPaycheck: 'split',
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    return () => {
      useBillsStore.setState({ byId: {} });
      useAllowancesStore.setState({ byId: {} });
    };
  },
};
export const EndedPaycheck: Story = {
  args: {
    occurrences: [occurrence('Gym', { periodId: 'p0', dueDate: '2026-11-25' })],
    periods: [
      { id: 'p0', startDate: '2026-11-20', endDate: '2026-12-03' },
      { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
    ],
    currentPeriod: { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  },
};
