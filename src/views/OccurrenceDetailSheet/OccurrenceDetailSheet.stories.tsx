import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { BillOccurrence } from '../../data/schemas';
import { OccurrenceDetailSheet } from './OccurrenceDetailSheet';

const base: BillOccurrence = {
  id: 'net_2026-12-10',
  itemId: 'net',
  itemKind: 'bill',
  name: 'Internet',
  categoryId: 'cat-internet',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'pay-2026-12-04',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

const meta = {
  title: 'Views/OccurrenceDetailSheet',
  component: OccurrenceDetailSheet,
  args: {
    occurrence: base,
    periods: [
      { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17' },
      { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31' },
    ],
    today: '2026-12-12',
    onSave: fn(() => Promise.resolve(null)),
    onClose: fn(),
  },
} satisfies Meta<typeof OccurrenceDetailSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Fixed: Story = {};
export const WithPayOnlineLink: Story = {
  args: { paymentUrl: 'https://water.example.com/pay' },
};
export const EstimatedMarkingPaid: Story = {
  args: {
    occurrence: { ...base, name: 'Power', plannedAmountCents: 12000 },
    isMarkingPaid: true,
  },
};
export const MarkingPaidFromBank: Story = {
  args: { isMarkingPaid: true, initialPayment: { amountCents: 8125, paidDate: '2026-12-11' } },
};
export const PaidByAutoPay: Story = {
  args: { occurrence: { ...base, isPaid: true, paidDate: '2026-12-10', paidBy: 'auto' } },
};
export const Moved: Story = {
  args: {
    occurrence: {
      ...base,
      dueDate: '2026-12-20',
      periodId: 'pay-2026-12-18',
      locked: true,
      plannedPayoff: false,
      notes: 'Company agreed to the 20th this month',
    },
  },
};
export const PayoffPlanned: Story = {
  args: { occurrence: { ...base, plannedPayoff: true } },
};
