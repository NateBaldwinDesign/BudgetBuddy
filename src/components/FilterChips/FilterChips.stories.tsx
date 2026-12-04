import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { FilterChips } from './FilterChips';

type Filter = 'all' | 'unpaid' | 'paid' | 'autoPay';
const options = [
  { id: 'all', label: 'All', count: 8 },
  { id: 'unpaid', label: 'Unpaid', count: 5 },
  { id: 'paid', label: 'Paid', count: 3 },
  { id: 'autoPay', label: 'Auto-pay', count: 4 },
] as const;

interface DemoProps {
  initial?: Filter | null;
  withCounts?: boolean;
  isLabelVisible?: boolean;
  collapseWhenNarrow?: boolean;
}

function Demo({
  initial = 'all',
  withCounts = true,
  isLabelVisible = false,
  collapseWhenNarrow = false,
}: DemoProps) {
  const [value, setValue] = useState<Filter | null>(initial);
  return (
    <FilterChips
      label="Show bills"
      isLabelVisible={isLabelVisible}
      collapseWhenNarrow={collapseWhenNarrow}
      options={withCounts ? options : options.map(({ id, label }) => ({ id, label }))}
      value={value}
      onChange={setValue}
    />
  );
}

const meta = { title: 'Components/FilterChips', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const AllChosen: Story = {};
export const UnpaidChosen: Story = { args: { initial: 'unpaid' } };
export const WithoutCounts: Story = { args: { withCounts: false } };
export const NothingChosenWithLabel: Story = {
  args: { initial: null, isLabelVisible: true },
};
export const PickerWhenNarrow: Story = {
  args: { isLabelVisible: true, collapseWhenNarrow: true },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: '12rem', resize: 'horizontal', overflow: 'auto' }}>
        <Story />
      </div>
    ),
  ],
};
