import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DateField, type DateFieldProps } from './DateField';

function Controlled(props: Omit<DateFieldProps, 'onChange' | 'value'> & { start: string }) {
  const [value, setValue] = useState(props.start);
  return <DateField {...props} value={value} onChange={setValue} />;
}

const meta = {
  title: 'Components/DateField',
  component: Controlled,
  args: { label: 'Next payday', start: '' },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Filled: Story = { args: { start: '2026-12-04' } };
export const WithHelp: Story = { args: { description: 'The Friday your next paycheck arrives' } };
export const Error: Story = { args: { errorMessage: 'Please pick a date' } };
export const Disabled: Story = { args: { start: '2026-12-04', isDisabled: true } };
