import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Select, type SelectProps } from './Select';

const OPTIONS = [
  { value: 'groceries', label: 'Groceries' },
  { value: 'gas', label: 'Gas' },
  { value: 'internet', label: 'Internet' },
];

function Controlled({
  start,
  options = OPTIONS,
  ...props
}: Omit<SelectProps<string>, 'onChange' | 'value' | 'options'> & {
  start: string | null;
  options?: SelectProps<string>['options'];
}) {
  const [value, setValue] = useState(start);
  return <Select {...props} options={options} value={value} onChange={setValue} />;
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

export const Grouped: Story = {
  args: {
    label: 'Line item',
    options: [
      { id: 'allowances', label: 'Allowances', options: OPTIONS },
      {
        id: 'christmas',
        label: 'Christmas shopping',
        options: [
          { value: 'azalea', label: 'Miralee budget - For Azalea' },
          { value: 'mom', label: 'Miralee budget - For Mom' },
          { value: 'not-planned', label: 'Not planned yet' },
        ],
      },
      { value: 'unassigned', label: 'Unassigned' },
    ],
  },
};

export const GroupedFilled: Story = { ...Grouped, args: { ...Grouped.args, start: 'azalea' } };
export const GroupedError: Story = {
  ...Grouped,
  args: { ...Grouped.args, errorMessage: 'Pick what it’s for' },
};
export const GroupedDisabled: Story = {
  ...GroupedFilled,
  args: { ...GroupedFilled.args, isDisabled: true },
};
