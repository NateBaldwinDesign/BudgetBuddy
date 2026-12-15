import { fn } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../Button';
import { ActionMenu } from './ActionMenu';

const meta = {
  title: 'Components/ActionMenu',
  component: ActionMenu,
  args: {
    label: 'More for Internet',
    items: [
      { id: 'previous', label: 'Move to previous paycheck', description: 'Dec 4', onAction: fn() },
      { id: 'next', label: 'Move to next paycheck', description: 'Dec 18', onAction: fn() },
    ],
  },
} satisfies Meta<typeof ActionMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithWarning: Story = {
  args: {
    items: [
      {
        id: 'next',
        label: 'Move to next paycheck',
        description: 'Jan 1 · Would be paid late',
        isWarning: true,
        onAction: fn(),
      },
    ],
  },
};
export const WithDisabledItems: Story = {
  args: {
    items: [
      {
        id: 'previous',
        label: 'Move to previous paycheck',
        description: 'Unmark paid to move it',
        isDisabled: true,
        onAction: fn(),
      },
      {
        id: 'next',
        label: 'Move to next paycheck',
        description: 'Unmark paid to move it',
        isDisabled: true,
        onAction: fn(),
      },
    ],
  },
};

/** Opens from a project Button instead of the ⋯ button. */
export const CustomTrigger: Story = {
  args: {
    label: 'Add',
    placement: 'top end',
    trigger: <Button variant="floating">Add</Button>,
    items: [
      { id: 'purchase', label: 'Purchase', onAction: fn() },
      { id: 'bill', label: 'One-time bill', onAction: fn() },
    ],
  },
};
