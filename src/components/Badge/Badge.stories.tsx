import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Auto-pay' },
} satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Secondary: Story = { args: { tone: 'secondary', children: 'Auto-pay' } };
export const Info: Story = { args: { tone: 'info', children: 'Estimated' } };
export const Success: Story = { args: { tone: 'success', children: 'Paid' } };
export const Warning: Story = { args: { tone: 'warning', children: 'Due soon' } };
export const Danger: Story = { args: { tone: 'danger', children: 'Overdue' } };
