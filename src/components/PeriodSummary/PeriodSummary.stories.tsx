import type { Meta, StoryObj } from '@storybook/react-vite';
import { PeriodSummary } from './PeriodSummary';

const healthy = {
  incomeIn: 320000,
  incomeNotReceived: 0,
  billsPlanned: 142500,
  billsPaid: 60000,
  plannedExpenses: 0,
  limitsTotal: 0,
  unassignedSpent: 0,
  overspent: 0,
  leftAfterBills: 177500,
  freeToSpend: 177500,
};

const meta = {
  title: 'Components/PeriodSummary',
  component: PeriodSummary,
  args: { totals: healthy },
} satisfies Meta<typeof PeriodSummary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Healthy: Story = {};
export const HealthyWithLimits: Story = {
  args: {
    totals: { ...healthy, plannedExpenses: 15000, limitsTotal: 90000, freeToSpend: 72500 },
  },
};
export const Short: Story = {
  args: { totals: { ...healthy, limitsTotal: 200000, freeToSpend: -22500 } },
};
export const Negative: Story = {
  args: {
    totals: { ...healthy, billsPlanned: 340000, leftAfterBills: -20000, freeToSpend: -20000 },
  },
};
export const MoneyNotReceivedYet: Story = {
  args: { totals: { ...healthy, incomeNotReceived: 160000 } },
};
export const WithUnassignedExpenses: Story = {
  args: { totals: { ...healthy, unassignedSpent: 4500, freeToSpend: 173000 } },
};
export const OverAllowances: Story = {
  args: {
    totals: { ...healthy, limitsTotal: 50000, overspent: 16300, freeToSpend: 111200 },
  },
};
export const WithoutStatus: Story = { args: { showStatus: false } };
export const BankExtra: Story = {
  args: {
    bankCheck: {
      bankCents: 250000,
      unpaidBillsCents: 120000,
      allowanceLeftCents: 40000,
      differenceCents: 90000,
    },
  },
};
export const BankBehind: Story = {
  args: {
    bankCheck: {
      bankCents: 120000,
      unpaidBillsCents: 120000,
      allowanceLeftCents: 40000,
      differenceCents: -40000,
    },
  },
};
