import { BillRow } from '../../components/BillRow';
import { EmptyState } from '../../components/EmptyState';
import type { BillOccurrence } from '../../data/schemas';
import {
  useBillsStore,
  useCategories,
  useOccurrencesForPeriod,
} from '../../data/stores/entityStores';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';

const amountOf = (occurrence: BillOccurrence) =>
  occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

/** The bills and debt payments planned for one pay period. */
export function PeriodBills({ periodId, today }: { periodId: string; today: PlainDate }) {
  const occurrences = useOccurrencesForPeriod(periodId);
  const billsById = useBillsStore((state) => state.byId);
  const categories = useCategories();
  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const total = occurrences.reduce((sum, occurrence) => sum + amountOf(occurrence), 0);

  return (
    <section className="paycheck-page__section" aria-labelledby="bills-heading">
      <div className="paycheck-page__heading-row">
        <h2 id="bills-heading">Bills</h2>
        <span className="paycheck-page__total">{formatMoney(total)}</span>
      </div>
      {occurrences.length === 0 ? (
        <EmptyState title="No bills in this pay period" />
      ) : (
        <ul className="paycheck-page__list">
          {occurrences.map((occurrence) => {
            const bill = billsById[occurrence.itemId];
            return (
              <BillRow
                key={occurrence.id}
                name={occurrence.name}
                dueDate={occurrence.dueDate}
                amountCents={amountOf(occurrence)}
                categoryName={categoryName(occurrence.categoryId)}
                isEstimated={
                  bill?.amountKind === 'estimated' && occurrence.actualAmountCents === null
                }
                isAutoPay={bill?.autoPay}
                isPaid={occurrence.isPaid}
                isOverdue={!occurrence.isPaid && occurrence.dueDate < today}
                isLocked={occurrence.locked}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
