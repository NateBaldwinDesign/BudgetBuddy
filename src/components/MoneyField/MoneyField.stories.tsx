import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MoneyField, type MoneyFieldProps } from './MoneyField';

function Controlled(
  props: Omit<MoneyFieldProps, 'onChange' | 'valueCents'> & { start: number | null },
) {
  const [value, setValue] = useState(props.start);
  return <MoneyField {...props} valueCents={value} onChange={setValue} />;
}

const meta = {
  title: 'Components/MoneyField',
  component: Controlled,
  args: { label: 'Amount', start: null },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Filled: Story = { args: { start: 8999 } };
export const WithHelp: Story = { args: { description: 'Best guess is fine for estimated bills' } };
export const Error: Story = { args: { errorMessage: 'Please add an amount' } };
export const Disabled: Story = { args: { start: 8999, isDisabled: true } };
export const AllowNegative: Story = { args: { start: -2500, allowNegative: true } };
