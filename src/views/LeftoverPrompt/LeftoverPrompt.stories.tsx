import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { LeftoverPrompt } from './LeftoverPrompt';

const meta = {
  title: 'Views/LeftoverPrompt',
  component: LeftoverPrompt,
  args: {
    startDate: '2026-12-04',
    endDate: '2026-12-17',
    leftoverCents: 21200,
    goals: [
      { id: 'trip', name: 'Beach trip' },
      { id: 'rainy', name: 'Rainy day' },
    ],
    onDecide: fn(),
    onLater: fn(),
  },
} satisfies Meta<typeof LeftoverPrompt>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MoneyLeft: Story = {};
export const NoGoalsYet: Story = { args: { goals: [] } };
export const NothingLeft: Story = { args: { leftoverCents: 0 } };
export const Short: Story = { args: { leftoverCents: -4000 } };
