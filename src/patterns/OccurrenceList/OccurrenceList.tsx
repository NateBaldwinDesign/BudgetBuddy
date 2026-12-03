import { useState } from 'react';
import { BillRow } from '../../components/BillRow';
import type { BillOccurrence } from '../../data/schemas';
import { useBillsStore, useCategories } from '../../data/stores/entityStores';
import { useAutoPayItemIds } from '../../data/stores/useAutoPayItemIds';
import {
  markOccurrencePaid,
  markOccurrenceUnpaid,
  saveOccurrenceDetails,
} from '../../data/stores/occurrenceActions';
import type { PlainDate } from '../../functions/plainDate';
import { OccurrenceDetailSheet } from '../../views/OccurrenceDetailSheet';
import './OccurrenceList.css';

const amountOf = (occurrence: BillOccurrence) =>
  occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

export interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface OccurrenceListProps {
  occurrences: readonly BillOccurrence[];
  /** All pay periods, so a moved bill can show which paycheck it lands in. */
  periods: readonly PeriodRange[];
  today: PlainDate;
}

/** A list of bill and debt payments we can check off as paid or open for details. */
export function OccurrenceList({ occurrences, periods, today }: OccurrenceListProps) {
  const billsById = useBillsStore((state) => state.byId);
  const autoPayItemIds = useAutoPayItemIds();
  const categories = useCategories();
  const [openId, setOpenId] = useState<string | null>(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const isEstimated = (occurrence: BillOccurrence) =>
    billsById[occurrence.itemId]?.amountKind === 'estimated' &&
    occurrence.actualAmountCents === null;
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
    <>
      <ul className="occurrence-list">
        {occurrences.map((occurrence) => (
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
      <OccurrenceDetailSheet
        occurrence={openOccurrence}
        periods={periods}
        today={today}
        isMarkingPaid={isMarkingPaid}
        onSave={(id, details) => saveOccurrenceDetails(id, details, today)}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
