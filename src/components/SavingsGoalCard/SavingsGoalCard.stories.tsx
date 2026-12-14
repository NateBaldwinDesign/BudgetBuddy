import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SavingsGoalCard } from './SavingsGoalCard';

const meta = {
  title: 'Components/SavingsGoalCard',
  component: SavingsGoalCard,
  decorators: [
    (Story) => (
      <ul style={{ listStyle: 'none', padding: 0 }}>
        <Story />
      </ul>
    ),
  ],
  args: {
    name: 'Beach trip',
    balanceCents: 30000,
    targetCents: 120000,
    targetDate: '2027-06-01',
    onMoveMoney: fn(),
    onEdit: fn(),
  },
} satisfies Meta<typeof SavingsGoalCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithTarget: Story = {};
export const NoTarget: Story = { args: { name: 'Rainy day', targetCents: null, targetDate: null } };
export const Reached: Story = { args: { balanceCents: 125000 } };
export const ReadOnly: Story = { args: { onMoveMoney: undefined, onEdit: undefined } };
export const WithLinkAndPlan: Story = {
  args: { href: '/savings/trip', planLabel: 'Saving $200.00 each paycheck' },
};
