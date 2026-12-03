import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextField } from './TextField';

const meta = {
  title: 'Components/TextField',
  component: TextField,
  args: { label: 'Name / Company' },
} satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { placeholder: 'e.g. Comcast' } };
export const Filled: Story = { args: { defaultValue: 'Comcast' } };
export const WithHelp: Story = { args: { description: 'As it shows on the bill' } };
export const WithPrefix: Story = { args: { label: 'Amount', prefix: '$', defaultValue: '89.99' } };
export const Error: Story = { args: { errorMessage: 'Please add a name' } };
export const Disabled: Story = { args: { defaultValue: 'Comcast', isDisabled: true } };
export const Multiline: Story = {
  args: { label: 'Paydays', isMultiline: true, placeholder: 'One date per line' },
};
