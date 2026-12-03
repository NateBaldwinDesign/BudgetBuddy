import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusBanner } from './StatusBanner';

const meta = {
  title: 'Components/StatusBanner',
  component: StatusBanner,
  args: { level: 'onTrack', reasons: [] },
} satisfies Meta<typeof StatusBanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OnTrack: Story = {};
export const Watch: Story = {
  args: {
    level: 'watch',
    reasons: ['Gas is getting close to its limit', 'Water is past due. Pay by Dec 13 to stay safe'],
  },
};
export const Danger: Story = {
  args: {
    level: 'danger',
    reasons: ['Phone is late', 'Groceries is at or over its limit', 'Only $42.00 free to spend'],
  },
};
