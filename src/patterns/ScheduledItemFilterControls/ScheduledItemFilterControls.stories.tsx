import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  NO_SCHEDULED_ITEM_FILTERS,
  type ScheduledItemFilters,
} from '../../functions/filterScheduledItems';
import { ScheduledItemFilterControls } from './ScheduledItemFilterControls';

function Demo({
  showType = true,
  showCategory = true,
  initial = {},
}: {
  showType?: boolean;
  showCategory?: boolean;
  initial?: Partial<ScheduledItemFilters>;
}) {
  const [filters, setFilters] = useState({ ...NO_SCHEDULED_ITEM_FILTERS, ...initial });
  return (
    <ScheduledItemFilterControls
      filters={filters}
      onChange={(changes) => setFilters({ ...filters, ...changes })}
      categories={[
        { id: 'housing', name: 'Housing' },
        { id: 'car', name: 'Car' },
      ]}
      showType={showType}
      showCategory={showCategory}
    />
  );
}

const meta = {
  title: 'Patterns/ScheduledItemFilterControls',
  component: Demo,
} satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ForBills: Story = {};
export const ForDebts: Story = { args: { showType: false, showCategory: false } };
export const WithChoices: Story = {
  args: {
    initial: { kind: 'bill', payMethod: 'autoPay', categoryId: 'car', frequency: 'monthly' },
  },
};
