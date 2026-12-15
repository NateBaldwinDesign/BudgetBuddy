import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import { Select } from '../../components/Select';
import type { Purchase } from '../../data/schemas';
import { useAllowances, usePurchasesStore } from '../../data/stores/entityStores';
import {
  filterPurchases,
  NO_ALLOWANCE,
  NO_PURCHASE_FILTERS,
  NON_BUDGET_LABEL,
  type PurchaseFilters,
} from '../../functions/filterPurchases';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { groupSplitPurchases } from '../../functions/groupSplitPurchases';
import type { PlainDate } from '../../functions/plainDate';
import { ListFinder } from '../../patterns/ListFinder';
import { PurchaseSheet } from '../PurchaseSheet';
import './PurchasesTab.css';

export interface PurchasesTabProps {
  periodId: string;
  today: PlainDate;
}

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
  const [filters, setFilters] = useState<PurchaseFilters>(NO_PURCHASE_FILTERS);

  const purchases = allPurchases
    .filter((purchase) => !purchase.deleted && purchase.periodId === periodId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const nameOf = (allowanceId: string | null) =>
    allowanceId === null
      ? NON_BUDGET_LABEL
      : (allowances.find((allowance) => allowance.id === allowanceId)?.name ?? 'Other');
  const shown = filterPurchases(purchases, filters, nameOf);
  const total = shown.reduce((sum, purchase) => sum + purchase.amountCents, 0);
  const isNarrowed = filters.search.trim() !== '' || filters.allowanceId !== 'all';
  const usedAllowances = allowances.filter((allowance) =>
    purchases.some((purchase) => purchase.allowanceId === allowance.id),
  );
  const hasNonBudget = purchases.some((purchase) => purchase.allowanceId === null);
  const allowanceChoices = usedAllowances.length + (hasNonBudget ? 1 : 0);
  const editing = purchases.find((purchase) => purchase.id === editingId) ?? null;

  return (
    <>
      <section className="purchases-tab__section" aria-labelledby="purchases-heading">
        <div className="purchases-tab__heading-row">
          <h2 id="purchases-heading">Purchases</h2>
          <span className="purchases-tab__total">{formatMoney(total)}</span>
        </div>
        {purchases.length > 0 && (
          <ListFinder
            searchLabel="Search purchases"
            placeholder="Search by place, note, or allowance"
            search={filters.search}
            onSearchChange={(search) => setFilters({ ...filters, search })}
            shownCount={shown.length}
            totalCount={purchases.length}
            isNarrowed={isNarrowed}
            onClear={() => setFilters(NO_PURCHASE_FILTERS)}
          >
            {allowanceChoices > 1 && (
              <Select
                label="Allowance"
                value={filters.allowanceId}
                onChange={(allowanceId) => setFilters({ ...filters, allowanceId })}
                options={[
                  { value: 'all', label: 'All allowances' },
                  ...usedAllowances.map((allowance) => ({
                    value: allowance.id,
                    label: allowance.name,
                  })),
                  ...(hasNonBudget ? [{ value: NO_ALLOWANCE, label: NON_BUDGET_LABEL }] : []),
                ]}
              />
            )}
          </ListFinder>
        )}
        {purchases.length === 0 ? (
          <EmptyState
            title="No purchases in this pay period"
            message="Tap Add, then Purchase, to log one."
          />
        ) : shown.length === 0 ? (
          <EmptyState title="No purchases match" message="Try a different search or allowance." />
        ) : (
          <ul className="purchases-tab__list">
            {groupSplitPurchases(shown).map(({ purchase, totalCents, partIds }) => {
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
