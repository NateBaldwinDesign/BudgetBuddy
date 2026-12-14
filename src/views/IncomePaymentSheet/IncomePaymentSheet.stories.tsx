import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { IncomeEntry } from '../../data/schemas';
import { IncomePaymentSheet } from './IncomePaymentSheet';

const entry: IncomeEntry = {
  id: 'pay',
  sourceId: 'job',
  source: 'paycheck',
  name: 'Paycheck',
  date: '2026-12-04',
  periodId: 'pay-2026-12-04',
  expectedCents: 250000,
  actualCents: null,
  isReceived: false,
  notes: '',
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

const meta = {
  title: 'Views/IncomePaymentSheet',
  component: IncomePaymentSheet,
  args: { entry, onClose: fn() },
} satisfies Meta<typeof IncomePaymentSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expected: Story = {};

export const ReceivedFromBank: Story = { args: { receivedCents: 248712 } };

export const OneTimeIncome: Story = {
  args: { entry: { ...entry, sourceId: null, name: 'Venmo from Sam', isReceived: true } },
};
