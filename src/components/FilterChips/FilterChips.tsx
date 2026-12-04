import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { Select } from '../Select';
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
  /** Show a picker instead when the chips don't fit (needs a visible label). */
  collapseWhenNarrow?: boolean;
}

/** A row of chips where one is chosen. Built on React Aria ToggleButtonGroup. */
export function FilterChips<Id extends string>({
  label,
  isLabelVisible = false,
  options,
  value,
  onChange,
  collapseWhenNarrow = false,
}: FilterChipsProps<Id>) {
  const labelId = useId();
  const fieldRef = useRef<HTMLDivElement>(null);
  const chipsWidth = useRef(0);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!collapseWhenNarrow || !field || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      // Chips' full width is only measurable while they're shown, so remember it.
      const chips = field.querySelector<HTMLElement>('.filter-chips');
      if (chips) chipsWidth.current = chips.scrollWidth;
      setIsCollapsed(field.clientWidth < chipsWidth.current);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(field);
    return () => observer.disconnect();
  }, [collapseWhenNarrow]);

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
    <div ref={fieldRef} className="filter-chips-field">
      {isCollapsed ? (
        <Select
          label={label}
          value={value}
          onChange={onChange}
          options={options.map((option) => ({
            value: option.id,
            label: option.count === undefined ? option.label : `${option.label} (${option.count})`,
          }))}
        />
      ) : (
        <>
          <span id={labelId} className="filter-chips-field__label">
            {label}
          </span>
          {group}
        </>
      )}
    </div>
  );
}
