import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ChoiceGroup } from './ChoiceGroup';

const meta = { title: 'Components/ChoiceGroup' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function ThemeChoice() {
  const [value, setValue] = useState<'system' | 'light' | 'dark'>('system');
  return (
    <ChoiceGroup
      label="Theme"
      value={value}
      onChange={setValue}
      options={[
        { value: 'system', label: 'Device' },
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
      ]}
    />
  );
}

function FilterChoice() {
  const [value, setValue] = useState<'all' | 'unpaid' | 'paid' | 'autoPay'>('all');
  return (
    <ChoiceGroup
      label="Show"
      value={value}
      onChange={setValue}
      options={[
        { value: 'all', label: 'All' },
        { value: 'unpaid', label: 'Unpaid' },
        { value: 'paid', label: 'Paid' },
        { value: 'autoPay', label: 'Auto-pay' },
      ]}
    />
  );
}

export const ThreeChoices: Story = { render: () => <ThemeChoice /> };
export const FourChoices: Story = { render: () => <FilterChoice /> };
export const DisabledWithDescription: Story = {
  render: () => (
    <ChoiceGroup
      label="Plan in"
      value="dollars"
      onChange={() => undefined}
      isDisabled
      description="Add money first to plan in percentages."
      options={[
        { value: 'percent', label: '%' },
        { value: 'dollars', label: '$' },
      ]}
    />
  ),
};
