import { FilterChips } from '../../components/FilterChips';
import { Select } from '../../components/Select';
import { FREQUENCY_LABELS, type ScheduleFrequency } from '../../functions/describeFrequency';
import type { ScheduledItemFilters } from '../../functions/filterScheduledItems';

export interface ScheduledItemFilterControlsProps {
  filters: ScheduledItemFilters;
  onChange: (changes: Partial<ScheduledItemFilters>) => void;
  /** The categories the listed items use, so the menu stays short. */
  categories: readonly { id: string; name: string }[];
  /** Show the Bill / Planned expense choice (bills only). */
  showType?: boolean;
  /** Show the Category menu (bills only; debts don't use categories). */
  showCategory?: boolean;
}

const FREQUENCIES = Object.keys(FREQUENCY_LABELS) as ScheduleFrequency[];

/** Type, pay method, category (bills only), and how-often filters for bills or debts. Goes inside ListFinder. */
export function ScheduledItemFilterControls({
  filters,
  onChange,
  categories,
  showType = false,
  showCategory = true,
}: ScheduledItemFilterControlsProps) {
  return (
    <>
      {showType && (
        <FilterChips
          label="Type"
          isLabelVisible
          collapseWhenNarrow
          value={filters.kind}
          onChange={(kind) => onChange({ kind })}
          options={[
            { id: 'all', label: 'All' },
            { id: 'bill', label: 'Bills' },
            { id: 'plannedExpense', label: 'Planned expenses' },
          ]}
        />
      )}
      <FilterChips
        label="Pay method"
        isLabelVisible
        collapseWhenNarrow
        value={filters.payMethod}
        onChange={(payMethod) => onChange({ payMethod })}
        options={[
          { id: 'all', label: 'All' },
          { id: 'autoPay', label: 'Auto-pay' },
          { id: 'manualPay', label: 'Pay myself' },
        ]}
      />
      {showCategory && (
        <Select
          label="Category"
          value={filters.categoryId}
          onChange={(categoryId) => onChange({ categoryId })}
          options={[
            { value: 'all', label: 'All categories' },
            ...categories.map((category) => ({ value: category.id, label: category.name })),
          ]}
        />
      )}
      <Select<ScheduleFrequency | 'all'>
        label="How often"
        value={filters.frequency}
        onChange={(frequency) => onChange({ frequency })}
        options={[
          { value: 'all', label: 'Any' },
          ...FREQUENCIES.map((value) => ({ value, label: FREQUENCY_LABELS[value] })),
        ]}
      />
    </>
  );
}
