import { ListFinder } from '../ListFinder';
import { ScheduledItemFilterControls } from './ScheduledItemFilterControls';
import type { ScheduledItemFinderState } from './useScheduledItemFinder';

export interface ScheduledItemFinderProps {
  finder: ScheduledItemFinderState;
  searchLabel: string;
  showType?: boolean;
}

/** ListFinder with the bill / debt filters, driven by useScheduledItemFinder. */
export function ScheduledItemFinder({ finder, searchLabel, showType }: ScheduledItemFinderProps) {
  return (
    <ListFinder
      searchLabel={searchLabel}
      placeholder="Search by name, category, or note"
      search={finder.filters.search}
      onSearchChange={(search) => finder.change({ search })}
      shownCount={finder.shown.length}
      totalCount={finder.totalCount}
      isNarrowed={finder.isNarrowed}
      onClear={finder.clear}
    >
      <ScheduledItemFilterControls
        filters={finder.filters}
        onChange={finder.change}
        categories={finder.usedCategories}
        showType={showType}
      />
    </ListFinder>
  );
}
