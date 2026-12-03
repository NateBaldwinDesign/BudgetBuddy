import type { Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Mark paid', variant: 'secondary' },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = { args: { variant: 'primary', children: 'Save bill' } };
export const Secondary: Story = {};
export const Quiet: Story = { args: { variant: 'quiet', children: 'Edit' } };
export const Danger: Story = { args: { variant: 'danger', children: 'Delete bill' } };
export const Disabled: Story = { args: { variant: 'primary', isDisabled: true } };
export const FullWidth: Story = { args: { variant: 'primary', isFullWidth: true } };
export const Floating: Story = {
  args: {
    variant: 'floating',
    children: (
      <>
        <Plus aria-hidden size={20} /> Purchase
      </>
    ),
  },
};
