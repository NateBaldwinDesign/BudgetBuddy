import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SavingsGoalSchema, SavingsPlanSchema } from '../../data/schemas';
import { useSavingsGoalsStore, useSavingsPlansStore } from '../../data/stores/entityStores';
import { SavingsSheet } from './SavingsSheet';

const meta = {
  title: 'Views/SavingsSheet',
  component: SavingsSheet,
  args: {
    goalId: 'trip',
    periodId: 'p',
    planId: 'plan',
    amountCents: 5000,
    today: '2026-12-20',
    onClose: fn(),
  },
  decorators: [
    (Story, context) => {
      const metadata = { updatedAt: '2026-12-01T00:00:00Z', updatedBy: '', deleted: false };
      useSavingsGoalsStore.setState({
        status: 'ready',
        byId: {
          trip: SavingsGoalSchema.parse({ ...metadata, id: 'trip', name: 'Trip', balanceCents: 0 }),
        },
      });
      useSavingsPlansStore.setState({
        status: 'ready',
        byId: {
          plan: SavingsPlanSchema.parse({
            ...metadata,
            id: 'plan',
            goalId: 'trip',
            periodId: 'p',
            amountCents: 5000,
            date: '2026-12-20',
            note: '',
            isTransferred: context.name === 'Transferred',
          }),
        },
      });
      return <Story />;
    },
  ],
} satisfies Meta<typeof SavingsSheet>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Planned: Story = {};
export const Transferred: Story = {};
