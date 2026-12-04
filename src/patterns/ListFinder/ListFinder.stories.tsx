import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { FilterChips } from '../../components/FilterChips';
import { Select } from '../../components/Select';
import { ListFinder } from './ListFinder';

const ITEMS = ['Rent', 'Car insurance', 'Phone', 'Water', 'Gym'];

function Demo({
  initialSearch = '',
  withFilters = true,
}: {
  initialSearch?: string;
  withFilters?: boolean;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [kind, setKind] = useState<'all' | 'bill' | 'debt'>('all');
  const [category, setCategory] = useState('all');
  const shown = ITEMS.filter((item) => item.toLowerCase().includes(search.toLowerCase()));
  const isNarrowed = search !== '' || kind !== 'all' || category !== 'all';
  return (
    <ListFinder
      searchLabel="Search bills and debts"
      placeholder="Search by name, category, or note"
      search={search}
      onSearchChange={setSearch}
      shownCount={shown.length}
      totalCount={ITEMS.length}
      isNarrowed={isNarrowed}
      onClear={() => {
        setSearch('');
        setKind('all');
        setCategory('all');
      }}
    >
      {withFilters && (
        <>
          <FilterChips
            label="Type"
            isLabelVisible
            value={kind}
            onChange={setKind}
            options={[
              { id: 'all', label: 'All' },
              { id: 'bill', label: 'Bills' },
              { id: 'debt', label: 'Debts' },
            ]}
          />
          <Select
            label="Category"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All categories' },
              { value: 'housing', label: 'Housing' },
              { value: 'car', label: 'Car' },
            ]}
          />
        </>
      )}
    </ListFinder>
  );
}

const meta = { title: 'Patterns/ListFinder', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Narrowed: Story = { args: { initialSearch: 'car' } };
export const SearchOnly: Story = { args: { withFilters: false } };
