import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SearchField } from './SearchField';

function Demo({
  initial = '',
  isLabelVisible = false,
}: {
  initial?: string;
  isLabelVisible?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <SearchField
      label="Search bills"
      isLabelVisible={isLabelVisible}
      placeholder="Search by name or category"
      value={value}
      onChange={setValue}
    />
  );
}

const meta = { title: 'Components/SearchField', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const WithText: Story = { args: { initial: 'insurance' } };
export const WithVisibleLabel: Story = { args: { isLabelVisible: true } };
