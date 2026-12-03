import type { Meta, StoryObj } from '@storybook/react-vite';
import { ConflictCard } from './ConflictCard';

const meta = {
  title: 'Patterns/ConflictCard',
  component: ConflictCard,
  args: {
    itemName: 'Netflix',
    fieldLabel: 'Amount',
    ourValue: '$15.49',
    theirValue: '$17.99',
    theirName: 'Sarah',
    onKeepMine: () => undefined,
    onKeepTheirs: () => undefined,
  },
} satisfies Meta<typeof ConflictCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const LongValues: Story = {
  args: {
    fieldLabel: 'Notes',
    ourValue: 'Call them in March to ask about the loyalty discount',
    theirValue: '(blank)',
  },
};
export const Busy: Story = { args: { isBusy: true } };
