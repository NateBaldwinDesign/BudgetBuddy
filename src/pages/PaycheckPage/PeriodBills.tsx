import { useMemo, useState } from 'react';
import { BillRow } from '../../components/BillRow';
import { EmptyState } from '../../components/EmptyState';
import { FilterChips } from '../../components/FilterChips';
import type { BillOccurrence } from '../../data/schemas';
import {
  useBillsStore,
  useCategories,
  useDebtsStore,
  useOccurrencesForPeriod,
} from '../../data/stores/entityStores';
import {
  markOccurrencePaid,
  markOccurrenceUnpaid,
  saveOccurrenceDetails,
} from '../../data/stores/occurrenceActions';
import {
  countOccurrencesByFilter,
  filterOccurrences,
  type OccurrenceFilter,
} from '../../functions/filterOccurrences';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { OccurrenceDetailSheet } from '../../views/OccurrenceDetailSheet';

const amountOf = (occurrence: BillOccurrence) =>
  occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

const FILTER_LABELS: Record<OccurrenceFilter, string> = {
  all: 'All',
  unpaid: 'Unpaid',
  paid: 'Paid',
  autoPay: 'Auto-pay',
};

const EMPTY_MESSAGES: Record<OccurrenceFilter, string> = {
  all: 'No bills in this pay period',
  unpaid: 'Everything here is paid',
  paid: 'Nothing paid yet',
  autoPay: 'No auto-pay bills here',
};

function useAutoPayItemIds(): Set<string> {
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  return useMemo(() => {
    const items = [...Object.values(billsById), ...Object.values(debtsById)];
    return new Set(items.filter((item) => item.autoPay && !item.deleted).map((item) => item.id));
  }, [billsById, debtsById]);
}

interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface PeriodBillsProps {
  periodId: string;
  /** All pay periods, so a moved bill can show which paycheck it lands in. */
  periods: readonly PeriodRange[];
  today: PlainDate;
}

/** The bills and debt payments planned for one pay period, with paid checks and filters. */
export function PeriodBills({ periodId, periods, today }: PeriodBillsProps) {
  const occurrences = useOccurrencesForPeriod(periodId);
  const billsById = useBillsStore((state) => state.byId);
  const autoPayItemIds = useAutoPayItemIds();
  const categories = useCategories();
  const [filter, setFilter] = useState<OccurrenceFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const isEstimated = (occurrence: BillOccurrence) =>
    billsById[occurrence.itemId]?.amountKind === 'estimated' &&
    occurrence.actualAmountCents === null;
  const total = occurrences.reduce((sum, occurrence) => sum + amountOf(occurrence), 0);
  const counts = countOccurrencesByFilter(occurrences, autoPayItemIds);
  const shown = filterOccurrences(occurrences, filter, autoPayItemIds);
  const openOccurrence = occurrences.find((occurrence) => occurrence.id === openId) ?? null;

  const openDetails = (id: string, markingPaid = false) => {
    setIsMarkingPaid(markingPaid);
    setOpenId(id);
  };

  const togglePaid = (occurrence: BillOccurrence, isPaid: boolean) => {
    if (!isPaid) void markOccurrenceUnpaid(occurrence.id);
    else if (isEstimated(occurrence)) openDetails(occurrence.id, true);
    else void markOccurrencePaid(occurrence.id);
  };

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
        <EmptyState title={EMPTY_MESSAGES[occurrences.length === 0 ? 'all' : filter]} />
      ) : (
        <ul className="paycheck-page__list">
          {shown.map((occurrence) => (
            <BillRow
              key={occurrence.id}
              name={occurrence.name}
              dueDate={occurrence.dueDate}
              amountCents={amountOf(occurrence)}
              categoryName={categoryName(occurrence.categoryId)}
              isEstimated={isEstimated(occurrence)}
              isAutoPay={autoPayItemIds.has(occurrence.itemId)}
              isPaid={occurrence.isPaid}
              isOverdue={!occurrence.isPaid && occurrence.dueDate < today}
              isLocked={occurrence.locked}
              isMoved={occurrence.dueDate !== occurrence.originalDueDate}
              onPress={() => openDetails(occurrence.id)}
              onTogglePaid={(isPaid) => togglePaid(occurrence, isPaid)}
            />
          ))}
        </ul>
      )}
      <OccurrenceDetailSheet
        occurrence={openOccurrence}
        periods={periods}
        today={today}
        isMarkingPaid={isMarkingPaid}
        onSave={(id, details) => saveOccurrenceDetails(id, details, today)}
        onClose={() => setOpenId(null)}
      />
    </section>
  );
}
