import { useState } from 'react';
import { Link } from 'wouter';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { FilterChips } from '../../components/FilterChips';
import { Select } from '../../components/Select';
import type { BillOccurrence } from '../../data/schemas';
import { saveBill } from '../../data/stores/billActions';
import { useCategories, useOccurrencesForPeriod } from '../../data/stores/entityStores';
import { createId } from '../../functions/createId';
import {
  countOccurrencesByFilter,
  filterOccurrences,
  narrowOccurrences,
  NO_OCCURRENCE_SEARCH,
  type OccurrenceFilter,
  type OccurrenceSearch,
} from '../../functions/filterOccurrences';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { useAutoPayItemIds } from '../../data/stores/useAutoPayItemIds';
import { BillForm, type BillFormValues } from '../../patterns/BillForm';
import { ListFinder } from '../../patterns/ListFinder';
import { OccurrenceList, type PeriodRange } from '../../patterns/OccurrenceList';

const amountOf = (occurrence: BillOccurrence) =>
  occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

const FILTER_LABELS: Record<OccurrenceFilter, string> = {
  all: 'All',
  unpaid: 'Unpaid',
  paid: 'Paid',
  autoPay: 'Auto-pay',
  manualPay: 'Manual pay',
};

const EMPTY_MESSAGES: Record<OccurrenceFilter, string> = {
  all: 'No bills in this pay period',
  unpaid: 'Everything here is paid',
  paid: 'Nothing paid yet',
  autoPay: 'No auto-pay bills here',
  manualPay: 'No manual-pay bills here',
};

export interface PeriodBillsProps {
  periodId: string;
  /** All pay periods, so a moved bill can show which paycheck it lands in. */
  periods: readonly PeriodRange[];
  today: PlainDate;
}

/** The bills and debt payments planned for one pay period, with paid checks and filters. */
export function PeriodBills({ periodId, periods, today }: PeriodBillsProps) {
  const occurrences = useOccurrencesForPeriod(periodId);
  const autoPayItemIds = useAutoPayItemIds();
  const categories = useCategories();
  const [filter, setFilter] = useState<OccurrenceFilter>('all');
  const [search, setSearch] = useState<OccurrenceSearch>(NO_OCCURRENCE_SEARCH);
  const [isAdding, setIsAdding] = useState(false);
  const total = occurrences.reduce((sum, occurrence) => sum + amountOf(occurrence), 0);
  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const usedCategories = categories.filter((category) =>
    occurrences.some((occurrence) => occurrence.categoryId === category.id),
  );
  const searched = narrowOccurrences(occurrences, search, categoryName);
  const counts = countOccurrencesByFilter(searched, autoPayItemIds);
  const shown = filterOccurrences(searched, filter, autoPayItemIds);
  const isSearching = search.search.trim() !== '' || search.categoryId !== 'all';
  // Bills in a paycheck that has ended stay put, so the history matches what happened.
  const period = periods.find((candidate) => candidate.id === periodId);
  const hasEnded = (period?.endDate ?? today) < today;
  const defaultDueDate = period && today < period.startDate ? period.startDate : today;

  const addOneTimeBill = (values: BillFormValues) => {
    setIsAdding(false);
    void saveBill({ id: createId(), endDate: null, active: true, ...values });
  };
  const currentPeriod = hasEnded
    ? (periods.find((period) => period.startDate <= today && today <= period.endDate) ?? null)
    : null;

  return (
    <section className="paycheck-page__section" aria-labelledby="bills-heading">
      <div className="paycheck-page__heading-row">
        <h2 id="bills-heading">Bills</h2>
        <span className="paycheck-page__total">{formatMoney(total)}</span>
      </div>
      {occurrences.length > 0 && (
        <ListFinder
          searchLabel="Search bills"
          placeholder="Search by name, category, or note"
          search={search.search}
          onSearchChange={(text) => setSearch({ ...search, search: text })}
          shownCount={shown.length}
          totalCount={occurrences.length}
          isNarrowed={isSearching || filter !== 'all'}
          onClear={() => {
            setSearch(NO_OCCURRENCE_SEARCH);
            setFilter('all');
          }}
        >
          <FilterChips
            label="Show bills"
            value={filter}
            onChange={setFilter}
            options={(Object.keys(FILTER_LABELS) as OccurrenceFilter[]).map((id) => ({
              id,
              label: FILTER_LABELS[id],
              count: counts[id],
            }))}
          />
          {usedCategories.length > 1 && (
            <Select
              label="Category"
              value={search.categoryId}
              onChange={(categoryId) => setSearch({ ...search, categoryId })}
              options={[
                { value: 'all', label: 'All categories' },
                ...usedCategories.map((category) => ({ value: category.id, label: category.name })),
              ]}
            />
          )}
        </ListFinder>
      )}
      {shown.length === 0 ? (
        <EmptyState
          title={
            occurrences.length > 0 && isSearching
              ? 'No bills match'
              : EMPTY_MESSAGES[occurrences.length === 0 ? 'all' : filter]
          }
          message={
            hasEnded && occurrences.length === 0
              ? 'If this paycheck is in your old spreadsheet, you can bring its tab in.'
              : undefined
          }
          action={
            hasEnded && occurrences.length === 0 ? (
              <Link href="/more/past-paychecks/import">Bring in old pay-period tabs</Link>
            ) : undefined
          }
        />
      ) : (
        <OccurrenceList
          occurrences={shown}
          periods={periods}
          today={today}
          canMove={!hasEnded}
          currentPeriod={currentPeriod}
        />
      )}
      {!hasEnded && (
        <>
          <Button variant="secondary" onPress={() => setIsAdding(true)}>
            Add one-time bill
          </Button>
          <BottomSheet title="Add one-time bill" isOpen={isAdding} onOpenChange={setIsAdding}>
            <BillForm
              isOneTime
              categories={categories}
              today={defaultDueDate}
              submitLabel="Add bill"
              onSubmit={addOneTimeBill}
              onCancel={() => setIsAdding(false)}
            />
          </BottomSheet>
        </>
      )}
    </section>
  );
}
