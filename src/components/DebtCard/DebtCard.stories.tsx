import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { DebtCard } from './DebtCard';

const meta = {
  title: 'Components/DebtCard',
  component: DebtCard,
  args: {
    name: 'Car loan',
    balanceCents: 1_250_000,
    aprPercent: 6.5,
    paidCents: 0,
    paymentCents: 40_000,
    schedule: { kind: 'monthlyOnDay', day: 15 },
    payoff: {
      status: 'paying',
      payoffDate: '2029-09-10',
      paymentsLeft: 33,
      totalInterestCents: 110_000,
    },
    onEdit: fn(),
  },
  decorators: [
    (Story) => (
      <ul style={{ listStyle: 'none', padding: 0 }}>
        <Story />
      </ul>
    ),
  ],
} satisfies Meta<typeof DebtCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const New: Story = {};
export const Halfway: Story = { args: { balanceCents: 625_000, paidCents: 625_000 } };
export const PaidOff: Story = {
  args: { balanceCents: 0, paidCents: 1_250_000, payoff: { status: 'paidOff' } },
};
export const NeverPaysOff: Story = {
  args: { name: 'Credit card', aprPercent: 29.9, payoff: { status: 'never' } },
};
export const WithLink: Story = { args: { href: '/debts/car' } };
export const WithoutPayment: Story = { args: { paymentCents: undefined, schedule: undefined } };
