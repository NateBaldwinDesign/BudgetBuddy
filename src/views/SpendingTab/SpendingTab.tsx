import type { Purchase } from '../../data/schemas';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LimitCard } from '../../components/LimitCard';
import { ListRow } from '../../components/ListRow';
import { useAllowances, usePurchasesStore } from '../../data/stores/entityStores';
import { useMiniBudgetCards } from '../../data/stores/miniBudgetCards';
import { useLimitSummaries, useWarningLevels } from '../../data/stores/useLimitSummaries';
import { getLimitStatus } from '../../functions/getLimitStatus';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { groupSplitPurchases } from '../../functions/groupSplitPurchases';
import type { PlainDate } from '../../functions/plainDate';
import { PeriodLimitSheet, type LimitSheetAllowance } from '../PeriodLimitSheet';
import { useMonthlyPlan } from '../../data/stores/monthlyPlan';
import { listMonthPeriodIds } from '../../functions/monthlyAllowances';
import { PurchaseSheet } from '../PurchaseSheet';
import { ShortfallBanner } from './ShortfallBanner';
import './SpendingTab.css';

export interface SpendingTabProps {
  periodId: string;
  /** Start date of the paycheck, e.g. "Dec 18". */
  periodLabel: string;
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

export function SpendingTab({ periodId, periodLabel, today }: SpendingTabProps) {
  const [, navigate] = useLocation();
  const allowances = useAllowances();
  const allPurchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const summaries = useLimitSummaries(periodId);
  const miniBudgets = useMiniBudgetCards(periodId);
  const levels = useWarningLevels();
  const [editingId, setEditingId] = useState<string | null>(null);
  const plan = useMonthlyPlan();
  const [limitAllowance, setLimitAllowance] = useState<LimitSheetAllowance | null>(null);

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
      <ShortfallBanner periodId={periodId} today={today} />
      <section className="spending-tab__section" aria-labelledby="limits-heading">
        <h2 id="limits-heading">Everyday spending</h2>
        {summaries.length === 0 ? (
          <EmptyState
            title="No allowances yet"
            message="Set how much you want to spend on things like groceries and gas each paycheck."
            action={
              <Button variant="secondary" onPress={() => navigate('/allowances')}>
                Set up allowances
              </Button>
            }
          />
        ) : (
          <ul className="spending-tab__cards">
            {summaries.map(({ summary, status }) => (
              <LimitCard
                key={summary.allowanceId}
                summary={summary}
                status={status}
                onPress={() =>
                  setLimitAllowance({
                    id: summary.allowanceId,
                    name: summary.allowanceName,
                    month: summary.monthLabel
                      ? {
                          label: summary.monthLabel,
                          firstPeriodId: listMonthPeriodIds(plan.periods, periodId)[0] ?? periodId,
                        }
                      : undefined,
                  })
                }
              />
            ))}
          </ul>
        )}
      </section>
      {miniBudgets.length > 0 && (
        <section className="spending-tab__section" aria-labelledby="mini-budgets-heading">
          <h2 id="mini-budgets-heading">Mini budgets</h2>
          <ul className="spending-tab__cards">
            {miniBudgets.map(({ allowanceId, name, summary }) => (
              <LimitCard
                key={allowanceId}
                summary={{
                  allowanceId,
                  allowanceName: name,
                  limitCents: summary.totalCents,
                  usedCents: summary.spentCents,
                }}
                status={getLimitStatus(summary.spentCents, summary.totalCents, levels)}
                note={`Mini budget · ${formatMoney(summary.plannedCents)} planned`}
                pressLabel={`Open ${name}`}
                onPress={() => navigate(`/allowances/${allowanceId}`)}
              />
            ))}
          </ul>
        </section>
      )}
      <section className="spending-tab__section" aria-labelledby="purchases-heading">
        <div className="spending-tab__heading-row">
          <h2 id="purchases-heading">Purchases</h2>
          <span className="spending-tab__total">{formatMoney(total)}</span>
        </div>
        {purchases.length === 0 ? (
          <EmptyState title="No purchases in this pay period" message="Tap Purchase to log one." />
        ) : (
          <ul className="spending-tab__list">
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
      <PeriodLimitSheet
        allowance={limitAllowance}
        periodId={periodId}
        periodLabel={periodLabel}
        onClose={() => setLimitAllowance(null)}
      />
    </>
  );
}
