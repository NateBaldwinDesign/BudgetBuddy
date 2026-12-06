import { useState } from 'react';
import { Link } from 'wouter';
import { EmptyState } from '../../components/EmptyState';
import { FilterChips } from '../../components/FilterChips';
import type { BillOccurrence } from '../../data/schemas';
import { useOccurrencesForPeriod } from '../../data/stores/entityStores';
import {
  countOccurrencesByFilter,
  filterOccurrences,
  type OccurrenceFilter,
} from '../../functions/filterOccurrences';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { useAutoPayItemIds } from '../../data/stores/useAutoPayItemIds';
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
  const [filter, setFilter] = useState<OccurrenceFilter>('all');
  const total = occurrences.reduce(
    (sum, occurrence) => (occurrence.plannedPayoff ? sum : sum + amountOf(occurrence)),
    0,
  );
  const counts = countOccurrencesByFilter(occurrences, autoPayItemIds);
  const shown = filterOccurrences(occurrences, filter, autoPayItemIds);
  // Bills in a paycheck that has ended stay put, so the history matches what happened.
  const hasEnded = (periods.find((period) => period.id === periodId)?.endDate ?? today) < today;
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
      )}
      {shown.length === 0 ? (
        <EmptyState
          title={EMPTY_MESSAGES[occurrences.length === 0 ? 'all' : filter]}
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
    </section>
  );
}
