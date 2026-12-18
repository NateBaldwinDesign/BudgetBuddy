import type { Meta, StoryObj } from '@storybook/react-vite';
import { projectPayoff } from '../../functions/projectPayoff';
import { projectSavings } from '../../functions/projectSavings';
import { BalanceChart } from './BalanceChart';

const card = {
  balanceCents: 645_823,
  aprPercent: 26.74,
  schedule: { kind: 'monthlyOnDay', day: 15 },
} as const;
const pointsFor = (paymentCents: number) => {
  const result = projectPayoff(card, paymentCents, '2026-12-01');
  return result.status === 'paidOff' ? [] : result.points;
};

const meta = {
  title: 'Components/BalanceChart',
  component: BalanceChart,
  args: {
    label: 'Balance over time',
    endDate: '2027-12-15',
    series: [
      { id: 'yours', name: 'Your payment', points: pointsFor(10_000) },
      { id: 'twelve', name: 'Paid off in 12 months', points: pointsFor(62_000) },
      { id: 'six', name: 'Paid off in 6 months', points: pointsFor(117_000) },
      { id: 'try', name: 'Trying $800.00', points: pointsFor(80_000) },
    ],
  },
} satisfies Meta<typeof BalanceChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FourPlans: Story = {};
export const OnePlan: Story = {
  args: { series: [{ id: 'yours', name: 'Your payment', points: pointsFor(62_000) }] },
};

const savingsPointsFor = (amountCents: number) => {
  const result = projectSavings(
    { balanceCents: 120_000, targetCents: 600_000 },
    amountCents,
    'paycheck',
    '2026-12-01',
    14,
  );
  return result.status === 'saving' ? result.points : [];
};

export const SavingsWithGoal: Story = {
  args: {
    label: 'Savings over time',
    endDate: '2027-12-01',
    goalCents: 600_000,
    series: [
      { id: 'yours', name: 'Your amount', points: savingsPointsFor(20_000) },
      { id: 'try', name: 'Trying $400.00', points: savingsPointsFor(40_000) },
    ],
  },
};
