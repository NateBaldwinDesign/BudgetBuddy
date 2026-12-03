import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import './FilterChips.css';

export interface FilterChipOption<Id extends string> {
  id: Id;
  label: string;
  /** How many items this chip would show. */
  count?: number;
}

export interface FilterChipsProps<Id extends string> {
  /** Spoken name for the group, e.g. "Show bills". */
  label: string;
  options: readonly FilterChipOption<Id>[];
  value: Id;
  onChange: (id: Id) => void;
}

/** A row of chips where exactly one is chosen. Built on React Aria ToggleButtonGroup. */
export function FilterChips<Id extends string>({
  label,
  options,
  value,
  onChange,
}: FilterChipsProps<Id>) {
  return (
    <ToggleButtonGroup
      className="filter-chips"
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const [chosen] = keys;
        const option = options.find((item) => item.id === chosen);
        if (option) onChange(option.id);
      }}
    >
      {options.map((option) => (
        <ToggleButton key={option.id} id={option.id} className="filter-chips__chip">
          {option.label}
          {option.count !== undefined && ' '}
          {option.count !== undefined && (
            <span className="filter-chips__count">{option.count}</span>
          )}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
