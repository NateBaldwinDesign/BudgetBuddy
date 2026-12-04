import type { Meta, StoryObj } from '@storybook/react-vite';
import { DebtPayoffPlanner } from './DebtPayoffPlanner';

const meta = {
  title: 'Views/DebtPayoffPlanner',
  component: DebtPayoffPlanner,
  args: {
    today: '2026-12-01',
    debt: {
      name: 'Chase Freedom',
      balanceCents: 645_823,
      aprPercent: 26.74,
      plannedPaymentCents: 10_000,
      schedule: { kind: 'monthlyOnDay', day: 15 },
    },
  },
} satisfies Meta<typeof DebtPayoffPlanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NeverPaysOff: Story = {};
export const PayingDown: Story = {
  args: { debt: { ...meta.args.debt, plannedPaymentCents: 40_000 } },
};
export const PaidOff: Story = { args: { debt: { ...meta.args.debt, balanceCents: 0 } } };
