import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Select, type SelectProps } from './Select';

const OPTIONS = [
  { value: 'groceries', label: 'Groceries' },
  { value: 'gas', label: 'Gas' },
  { value: 'internet', label: 'Internet' },
];

function Controlled(
  props: Omit<SelectProps<string>, 'onChange' | 'value' | 'options'> & { start: string | null },
) {
  const [value, setValue] = useState(props.start);
  return <Select {...props} options={OPTIONS} value={value} onChange={setValue} />;
}

const meta = {
  title: 'Components/Select',
  component: Controlled,
  args: { label: 'Category', start: null },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Filled: Story = { args: { start: 'gas' } };
export const WithHelp: Story = { args: { description: 'You can add categories in More' } };
export const Error: Story = { args: { errorMessage: 'Please choose a category' } };
export const Disabled: Story = { args: { start: 'gas', isDisabled: true } };
