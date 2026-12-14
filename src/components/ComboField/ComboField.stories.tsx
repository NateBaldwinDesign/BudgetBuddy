import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { matchMerchants } from '../../functions/matchMerchants';
import { ComboField, type ComboFieldProps } from './ComboField';

const merchants = ['Maverik', 'Costco', 'Walmart', 'Smith’s', 'Target', 'Amazon'];

function Interactive(props: Partial<ComboFieldProps>) {
  const [value, setValue] = useState(props.value ?? '');
  return (
    <ComboField
      label="Where (optional)"
      placeholder="Maverik"
      {...props}
      value={value}
      onChange={setValue}
      options={merchants}
      suggestions={matchMerchants(merchants, value)}
    />
  );
}

const meta = {
  title: 'Components/ComboField',
  component: ComboField,
  args: { label: 'Where (optional)', value: '', onChange: () => {}, options: [], suggestions: [] },
  render: (args) => <Interactive {...args} />,
} satisfies Meta<typeof ComboField>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Type 3 letters (like "mav" or "mar") to see suggestions. */
export const Default: Story = {};
export const Filled: Story = { args: { value: 'Costco' } };
export const WithDescription: Story = {
  args: { description: 'Start typing to pick a place you’ve used before.' },
};
export const WithError: Story = { args: { errorMessage: 'Keep it under 60 letters' } };
