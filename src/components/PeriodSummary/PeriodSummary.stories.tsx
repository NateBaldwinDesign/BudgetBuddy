import type { Meta, StoryObj } from '@storybook/react-vite';
import { PeriodSummary } from './PeriodSummary';

const healthy = {
  incomeInCents: 320000,
  incomeNotReceivedCents: 0,
  billsCents: 142500,
  allowancesCents: 90000,
  overagesCents: 0,
  nonBudgetSpendingCents: 0,
  leftInPaycheckCents: 87500,
  payoffCents: 0,
  leftIfPaidOffCents: 87500,
};

const meta = {
  title: 'Components/PeriodSummary',
  component: PeriodSummary,
  args: { totals: healthy },
} satisfies Meta<typeof PeriodSummary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Healthy: Story = {};
export const NoAllowances: Story = {
  args: { totals: { ...healthy, allowancesCents: 0, leftInPaycheckCents: 177500 } },
};
export const Negative: Story = {
  args: { totals: { ...healthy, billsCents: 252500, leftInPaycheckCents: -22500 } },
};
export const MoneyNotReceivedYet: Story = {
  args: { totals: { ...healthy, incomeNotReceivedCents: 160000 } },
};
export const WithOveragesAndNonBudgetSpending: Story = {
  args: {
    totals: {
      ...healthy,
      overagesCents: 16300,
      nonBudgetSpendingCents: 4500,
      leftInPaycheckCents: 66700,
    },
  },
};
export const DebtsBeingPaidOff: Story = {
  args: { totals: { ...healthy, payoffCents: 45000, leftIfPaidOffCents: 132500 } },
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
