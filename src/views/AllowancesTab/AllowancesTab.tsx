import { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LimitCard } from '../../components/LimitCard';
import { useMiniBudgetCards } from '../../data/stores/miniBudgetCards';
import { useLimitSummaries, useWarningLevels } from '../../data/stores/useLimitSummaries';
import { getLimitStatus } from '../../functions/getLimitStatus';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { PeriodLimitSheet, type LimitSheetAllowance } from '../PeriodLimitSheet';
import { useMonthlyPlan } from '../../data/stores/monthlyPlan';
import { allowanceMonthStartId, paycheckFor } from '../../functions/monthlyAllowances';
import { ShortfallBanner } from './ShortfallBanner';
import './AllowancesTab.css';

export interface AllowancesTabProps {
  periodId: string;
  /** Start date of the paycheck, e.g. "Dec 18". */
  periodLabel: string;
  today: PlainDate;
}

/** One paycheck's allowances: how much each has used, plus mini budgets open during it. */
export function AllowancesTab({ periodId, periodLabel, today }: AllowancesTabProps) {
  const [, navigate] = useLocation();
  const summaries = useLimitSummaries(periodId);
  const miniBudgets = useMiniBudgetCards(periodId);
  const levels = useWarningLevels();
  const plan = useMonthlyPlan();
  const [limitAllowance, setLimitAllowance] = useState<LimitSheetAllowance | null>(null);
  // A $0 allowance with nothing spent was skipped (or never planned) for this paycheck.
  const isSkipped = ({ summary }: (typeof summaries)[number]) =>
    summary.limitCents === 0 && summary.usedCents === 0;
  const shownSummaries = summaries.filter((row) => !isSkipped(row));
  const skippedSummaries = summaries.filter(isSkipped);
  const openLimitSheet = ({ summary }: (typeof summaries)[number]) =>
    setLimitAllowance({
      id: summary.allowanceId,
      name: summary.allowanceName,
      month: summary.monthLabel
        ? {
            label: summary.monthLabel,
            firstPeriodId: allowanceMonthStartId(
              plan.periods,
              periodId,
              paycheckFor(plan, summary.allowanceId),
            ),
          }
        : undefined,
    });

  return (
    <>
      <ShortfallBanner periodId={periodId} today={today} />
      <section className="allowances-tab__section" aria-labelledby="limits-heading">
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
          <ul className="allowances-tab__cards">
            {shownSummaries.map((row) => (
              <LimitCard
                key={row.summary.allowanceId}
                summary={row.summary}
                status={row.status}
                onPress={() => openLimitSheet(row)}
              />
            ))}
          </ul>
        )}
      </section>
      {skippedSummaries.length > 0 && (
        <section className="allowances-tab__skipped" aria-labelledby="skipped-heading">
          <h3 id="skipped-heading" className="allowances-tab__skipped-heading">
            Skipped this paycheck
          </h3>
          <div className="allowances-tab__skipped-list">
            {skippedSummaries.map((row) => (
              <Button
                key={row.summary.allowanceId}
                variant="secondary"
                onPress={() => openLimitSheet(row)}
              >
                {row.summary.allowanceName}
              </Button>
            ))}
          </div>
        </section>
      )}
      {miniBudgets.length > 0 && (
        <section className="allowances-tab__section" aria-labelledby="mini-budgets-heading">
          <h2 id="mini-budgets-heading">Mini budgets</h2>
          <ul className="allowances-tab__cards">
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
      <PeriodLimitSheet
        allowance={limitAllowance}
        periodId={periodId}
        periodLabel={periodLabel}
        onClose={() => setLimitAllowance(null)}
      />
    </>
  );
}
