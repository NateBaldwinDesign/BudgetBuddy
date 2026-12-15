import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import type { Purchase } from '../../data/schemas';
import { useAllowances, usePurchasesStore } from '../../data/stores/entityStores';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { groupSplitPurchases } from '../../functions/groupSplitPurchases';
import type { PlainDate } from '../../functions/plainDate';
import { PurchaseSheet } from '../PurchaseSheet';
import './PurchasesTab.css';

export interface PurchasesTabProps {
  periodId: string;
  today: PlainDate;
}

/** One paycheck's everyday spending: each allowance, how much is used, and the purchases. */
/** "Dec 19 · Groceries", plus the note when the merchant is the title and the note says more. */
function describePurchase(purchase: Purchase, allowanceName: string): string {
  const parts = [formatShortDate(purchase.date), allowanceName];
  const note = purchase.note.trim();
  if (
    purchase.merchant &&
    note &&
    note.toLocaleLowerCase() !== purchase.merchant.toLocaleLowerCase()
  ) {
    parts.push(note);
  }
  return parts.join(' · ');
}

/** One paycheck's purchases, newest first. Each opens to edit. */
export function PurchasesTab({ periodId, today }: PurchasesTabProps) {
  const allowances = useAllowances();
  const allPurchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const [editingId, setEditingId] = useState<string | null>(null);

  const purchases = allPurchases
    .filter((purchase) => !purchase.deleted && purchase.periodId === periodId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = purchases.reduce((sum, purchase) => sum + purchase.amountCents, 0);
  const nameOf = (allowanceId: string | null) =>
    allowanceId === null
      ? 'Non-budget spending'
      : (allowances.find((allowance) => allowance.id === allowanceId)?.name ?? 'Other');
  const editing = purchases.find((purchase) => purchase.id === editingId) ?? null;

  return (
    <>
      <section className="purchases-tab__section" aria-labelledby="purchases-heading">
        <div className="purchases-tab__heading-row">
          <h2 id="purchases-heading">Purchases</h2>
          <span className="purchases-tab__total">{formatMoney(total)}</span>
        </div>
        {purchases.length === 0 ? (
          <EmptyState title="No purchases in this pay period" message="Tap Purchase to log one." />
        ) : (
          <ul className="purchases-tab__list">
            {groupSplitPurchases(purchases).map(({ purchase, totalCents, partIds }) => {
              const label =
                partIds.length > 1 ? `Split ${partIds.length} ways` : nameOf(purchase.allowanceId);
              return (
                <ListRow
                  key={purchase.id}
                  title={purchase.merchant || purchase.note || label}
                  subtitle={describePurchase(purchase, label)}
                  end={formatMoney(totalCents)}
                  onPress={() => setEditingId(purchase.id)}
                />
              );
            })}
          </ul>
        )}
      </section>
      <PurchaseSheet
        isOpen={editing !== null}
        purchase={editing}
        today={today}
        onClose={() => setEditingId(null)}
      />
    </>
  );
}
