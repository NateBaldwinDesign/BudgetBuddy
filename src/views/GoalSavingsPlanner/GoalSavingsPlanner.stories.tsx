import type { Meta, StoryObj } from '@storybook/react-vite';
import { GoalSavingsPlanner } from './GoalSavingsPlanner';

const meta = {
  title: 'Views/GoalSavingsPlanner',
  component: GoalSavingsPlanner,
  args: {
    today: '2026-12-01',
    payPeriodDays: 14,
    goal: {
      balanceCents: 120_000,
      targetCents: 600_000,
      targetDate: '2027-08-01',
      regularAmountCents: 20_000,
      frequency: 'paycheck',
    },
  },
} satisfies Meta<typeof GoalSavingsPlanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const EachPaycheck: Story = {};
export const EachMonth: Story = {
  args: { goal: { ...meta.args.goal, frequency: 'month', regularAmountCents: 50_000 } },
};
export const NoTargetDate: Story = {
  args: { goal: { ...meta.args.goal, targetDate: null } },
};
export const NoRegularAmount: Story = {
  args: { goal: { ...meta.args.goal, regularAmountCents: 0 } },
};
