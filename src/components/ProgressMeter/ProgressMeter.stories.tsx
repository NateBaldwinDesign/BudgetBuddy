import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressMeter } from './ProgressMeter';

const meta = {
  title: 'Components/ProgressMeter',
  component: ProgressMeter,
  args: {
    label: 'Groceries',
    value: 20000,
    maxValue: 40000,
    valueLabel: '$200.00 of $400.00',
    status: 'ok',
  },
} satisfies Meta<typeof ProgressMeter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OnTrack: Story = {};
export const HeadsUp: Story = { args: { value: 31000, status: 'info' } };
export const GettingClose: Story = { args: { value: 37000, status: 'caution' } };
export const AtLimit: Story = { args: { value: 45000, status: 'danger' } };
export const LabelHidden: Story = { args: { isLabelHidden: true } };
