import type { ReactNode } from 'react';
import { Button } from '../../components/Button';
import { SearchField } from '../../components/SearchField';
import './ListFinder.css';

export interface ListFinderProps {
  /** Spoken name for the search box, e.g. "Search bills and debts". */
  searchLabel: string;
  placeholder?: string;
  search: string;
  onSearchChange: (search: string) => void;
  /** How many items match, and how many there are in all. */
  shownCount: number;
  totalCount: number;
  /** True when the search or any filter narrows the list. */
  isNarrowed: boolean;
  /** Empties the search and sets every filter back to "All". */
  onClear: () => void;
  /** Filter controls, usually FilterChips and Selects. */
  children?: ReactNode;
}

/** A search box with filters for any list page, plus "Showing X of Y" and Clear filters. */
export function ListFinder({
  searchLabel,
  placeholder = 'Search',
  search,
  onSearchChange,
  shownCount,
  totalCount,
  isNarrowed,
  onClear,
  children,
}: ListFinderProps) {
  return (
    <search className="list-finder">
      <SearchField
        label={searchLabel}
        placeholder={placeholder}
        value={search}
        onChange={onSearchChange}
      />
      {children && <div className="list-finder__filters">{children}</div>}
      <div className="list-finder__summary">
        <p role="status" className="list-finder__count">
          {isNarrowed ? `Showing ${shownCount} of ${totalCount}` : ''}
        </p>
        {isNarrowed && (
          <Button variant="quiet" onPress={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </search>
  );
}
