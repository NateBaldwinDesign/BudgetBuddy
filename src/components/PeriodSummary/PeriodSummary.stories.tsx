import type { Meta, StoryObj } from '@storybook/react-vite';
import { PeriodSummary } from './PeriodSummary';

const healthy = {
  incomeInCents: 320000,
  incomeNotReceivedCents: 0,
  carryoverCents: 0,
  correctionCents: 0,
  billsCents: 142500,
  allowancesCents: 90000,
  overagesCents: 0,
  nonBudgetSpendingCents: 0,
  savingsCents: 0,
  setAsideCents: 0,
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
export const PlannedTransfers: Story = {
  args: {
    hasTasks: true,
    totals: {
      ...healthy,
      incomeNotReceivedCents: 11200,
      savingsCents: 20000,
      savingsNotTransferredCents: 15000,
      setAsideCents: 5000,
      setAsideNotTransferredCents: 2500,
      leftInPaycheckCents: 62500,
    },
  },
};
export const LegacyTransferStatus: Story = {
  args: {
    hasTasks: true,
    totals: {
      ...healthy,
      setAsideCents: 5000,
      setAsideUntrackedCents: 5000,
      leftInPaycheckCents: 82500,
    },
  },
};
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
export const FromLastPaycheck: Story = {
  args: {
    totals: { ...healthy, carryoverCents: 12500, leftInPaycheckCents: 100000 },
    carryover: { cents: 12500, calculatedCents: 12500, isCorrected: false },
    onFixCarryover: () => undefined,
  },
};
export const FromLastPaycheckCorrected: Story = {
  args: {
    totals: { ...healthy, carryoverCents: -5000, leftInPaycheckCents: 82500 },
    carryover: { cents: -5000, calculatedCents: 48000, isCorrected: true },
    onFixCarryover: () => undefined,
  },
};
export const WithBalanceCorrection: Story = {
  args: { totals: { ...healthy, correctionCents: -4000, leftInPaycheckCents: 83500 } },
};
export const WithSavings: Story = {
  args: { totals: { ...healthy, savingsCents: 20000, leftInPaycheckCents: 67500 } },
};
export const WithSetAside: Story = {
  args: { totals: { ...healthy, setAsideCents: 20000, leftInPaycheckCents: 67500 } },
};
export const MiniBudgetPurchasesAndReserve: Story = {
  args: {
    totals: {
      ...healthy,
      miniBudgetSpendingCents: 10000,
      setAsideCents: 20000,
      leftInPaycheckCents: 57500,
    },
  },
};
export const ReleasedReserve: Story = {
  args: { totals: { ...healthy, releasedReserveCents: 5000, leftInPaycheckCents: 92500 } },
};
export const SourceNeedsReview: Story = {
  args: {
    totals: {
      ...healthy,
      accountingIssues: ['Holiday funding needs its availability date reviewed.'],
    },
  },
};
