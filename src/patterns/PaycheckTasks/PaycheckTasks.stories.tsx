import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PaycheckTasks } from './PaycheckTasks';

const meta = {
  title: 'Patterns/PaycheckTasks',
  component: PaycheckTasks,
  args: {
    today: '2026-12-20',
    onOpen: fn(),
    tasks: [
      {
        id: 'income',
        periodId: 'p',
        kind: 'income',
        title: 'Refund',
        amountCents: 11200,
        date: '2026-12-24',
      },
      {
        id: 'trip',
        periodId: 'p',
        kind: 'savings',
        title: 'Trip',
        amountCents: 5000,
        date: '2026-12-20',
      },
      {
        id: 'bill',
        periodId: 'p',
        kind: 'bill',
        title: 'Power',
        amountCents: 9500,
        date: '2026-12-19',
      },
    ],
  },
} satisfies Meta<typeof PaycheckTasks>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Collapsed: Story = {};
export const Expanded: Story = { args: { defaultExpanded: true } };
export const FromEarlierPaycheck: Story = {
  args: {
    defaultExpanded: true,
    earlierPaychecks: { old: '2026-12-04' },
    tasks: [
      {
        id: 'gifts',
        periodId: 'old',
        kind: 'funding',
        title: 'Holiday gifts',
        amountCents: 15000,
        date: '2026-12-20',
      },
      {
        id: 'trip',
        periodId: 'p',
        kind: 'savings',
        title: 'Trip',
        amountCents: 5000,
        date: '2026-12-20',
      },
    ],
  },
};
export const AllDone: Story = { args: { tasks: [] } };
export const Loading: Story = { args: { tasks: [], isLoading: true } };
export const LoadError: Story = {
  args: { tasks: [], error: 'Reminders could not load. Reopen this paycheck to try again.' },
};
export const LegacyStatus: Story = {
  args: {
    defaultExpanded: true,
    tasks: [
      {
        id: 'old',
        periodId: 'p',
        kind: 'checkFunding',
        title: 'Holiday gifts',
        amountCents: 15000,
        date: '2026-12-20',
      },
    ],
  },
};
