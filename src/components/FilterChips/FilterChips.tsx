import { useId } from 'react';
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
  /** Show the label above the chips (e.g. in a form). */
  isLabelVisible?: boolean;
  options: readonly FilterChipOption<Id>[];
  /** null when nothing is chosen yet; once chosen, a chip can't be un-chosen. */
  value: Id | null;
  onChange: (id: Id) => void;
}

/** A row of chips where one is chosen. Built on React Aria ToggleButtonGroup. */
export function FilterChips<Id extends string>({
  label,
  isLabelVisible = false,
  options,
  value,
  onChange,
}: FilterChipsProps<Id>) {
  const labelId = useId();
  const group = (
    <ToggleButtonGroup
      className="filter-chips"
      {...(isLabelVisible ? { 'aria-labelledby': labelId } : { 'aria-label': label })}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={value === null ? [] : [value]}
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
  if (!isLabelVisible) return group;
  return (
    <div className="filter-chips-field">
      <span id={labelId} className="filter-chips-field__label">
        {label}
      </span>
      {group}
    </div>
  );
}
