import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PaidToggle } from './PaidToggle';

const meta = {
  title: 'Components/PaidToggle',
  component: PaidToggle,
  args: { name: 'Verizon', isPaid: false, onChange: fn() },
} satisfies Meta<typeof PaidToggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Unpaid: Story = {};
export const Paid: Story = { args: { isPaid: true } };
export const Disabled: Story = { args: { isDisabled: true } };
export const SavedGoal: Story = { args: { name: 'Beach trip', action: 'saved', isPaid: true } };
