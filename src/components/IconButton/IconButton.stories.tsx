import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChevronLeft, Plus } from 'lucide-react';
import { IconButton } from './IconButton';

const meta = {
  title: 'Components/IconButton',
  component: IconButton,
  args: { label: 'Add bill', icon: Plus },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Quiet: Story = {};
export const Secondary: Story = {
  args: { variant: 'secondary', label: 'Previous paycheck', icon: ChevronLeft },
};
export const Disabled: Story = { args: { isDisabled: true } };
