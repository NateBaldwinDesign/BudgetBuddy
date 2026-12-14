import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { MiniBudgetFunding } from './MiniBudgetFunding';

const meta = {
  title: 'Patterns/MiniBudgetFunding',
  component: MiniBudgetFunding,
  args: {
    rows: [
      { id: 'f1', source: 'paycheck', sourceId: 'p1', label: 'Dec 4 paycheck', cents: 20000 },
      { id: 'f2', source: 'savings', sourceId: 'g1', label: 'From Christmas fund', cents: 30000 },
    ],
    paychecks: [
      { value: 'p1', label: 'Dec 4 paycheck' },
      { value: 'p2', label: 'Dec 18 paycheck' },
    ],
    goals: [
      { value: 'g1', label: 'Christmas fund ($500.00 saved)' },
      { value: 'g2', label: 'Vacation ($1,200.00 saved)' },
    ],
    onSave: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof MiniBudgetFunding>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithMoneyIn: Story = {};
export const Empty: Story = { args: { rows: [] } };
export const NoSavingsGoals: Story = { args: { rows: [], goals: [] } };
