import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LimitCard } from '../../components/LimitCard';
import { ListRow } from '../../components/ListRow';
import { PeriodSwitcher } from '../../components/PeriodSwitcher';
import {
  useCategories,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { useSetting } from '../../data/stores/settings';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { getLimitStatus } from '../../functions/getLimitStatus';
import { todayPlainDate } from '../../functions/plainDate';
import { summarizeLimits } from '../../functions/summarizeLimits';
import { LimitsSheet } from '../../views/LimitsSheet';
import { AddPurchaseButton, PurchaseSheet } from '../../views/PurchaseSheet';
import './SpendingPage.css';

function useWarningLevels() {
  const info = useSetting('warningInfoPercent');
  const caution = useSetting('warningCautionPercent');
  const danger = useSetting('warningDangerPercent');
  return useMemo(
    () => ({ info: Number(info), caution: Number(caution), danger: Number(danger) }),
    [info, caution, danger],
  );
}

export function SpendingPage() {
  const today = todayPlainDate();
  const { periods, periodId, currentId, setChosenId } = usePeriodChoice(today);
  const categories = useCategories();
  const limits = useSpendingLimitsStore(useShallow((state) => Object.values(state.byId)));
  const allPurchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const levels = useWarningLevels();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isEditingLimits, setIsEditingLimits] = useState(false);

  const summaries = useMemo(
    () => summarizeLimits({ categories, limits, purchases: allPurchases, periodId }),
    [categories, limits, allPurchases, periodId],
  );
  const purchases = allPurchases
    .filter((purchase) => !purchase.deleted && purchase.periodId === periodId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = purchases.reduce((sum, purchase) => sum + purchase.amountCents, 0);
  const nameOf = (categoryId: string) =>
    categories.find((category) => category.id === categoryId)?.name ?? 'Other';
  const editing = purchases.find((purchase) => purchase.id === editingId) ?? null;

  return (
    <>
      <h1 className="visually-hidden">Spending</h1>
      {periods.length > 0 && (
        <PeriodSwitcher
          periods={periods}
          value={periodId}
          currentId={currentId}
          onChange={setChosenId}
        />
      )}
      <section className="spending-page__section" aria-labelledby="limits-heading">
        <div className="spending-page__heading-row">
          <h2 id="limits-heading">Spending limits</h2>
          <Button variant="quiet" onPress={() => setIsEditingLimits(true)}>
            Edit limits
          </Button>
        </div>
        {summaries.length === 0 ? (
          <EmptyState
            title="No spending limits yet"
            message="Set how much you want to spend on things like groceries and gas each paycheck."
          />
        ) : (
          <ul className="spending-page__cards">
            {summaries.map((summary) => (
              <LimitCard
                key={summary.categoryId}
                summary={summary}
                status={
                  summary.limitCents === null
                    ? 'ok'
                    : getLimitStatus(summary.usedCents, summary.limitCents, levels)
                }
              />
            ))}
          </ul>
        )}
      </section>
      <section className="spending-page__section" aria-labelledby="purchases-heading">
        <div className="spending-page__heading-row">
          <h2 id="purchases-heading">Purchases</h2>
          <span className="spending-page__total">{formatMoney(total)}</span>
        </div>
        {purchases.length === 0 ? (
          <EmptyState title="No purchases in this pay period" message="Tap Purchase to log one." />
        ) : (
          <ul className="spending-page__list">
            {purchases.map((purchase) => (
              <ListRow
                key={purchase.id}
                title={purchase.note || nameOf(purchase.categoryId)}
                subtitle={`${formatShortDate(purchase.date)} · ${nameOf(purchase.categoryId)}`}
                end={formatMoney(purchase.amountCents)}
                onPress={() => setEditingId(purchase.id)}
              />
            ))}
          </ul>
        )}
      </section>
      <PurchaseSheet
        isOpen={editing !== null}
        purchase={editing}
        today={today}
        onClose={() => setEditingId(null)}
      />
      <LimitsSheet
        isOpen={isEditingLimits}
        periodId={periodId}
        onClose={() => setIsEditingLimits(false)}
      />
      <AddPurchaseButton today={today} />
    </>
  );
}

export default SpendingPage;
