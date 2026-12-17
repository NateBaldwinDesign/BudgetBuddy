import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LimitCard } from '../../components/LimitCard';
import { BottomSheet } from '../../components/BottomSheet';
import { Select } from '../../components/Select';
import { usePayPeriodsStore, useSettingsStore } from '../../data/stores/entityStores';
import { useMiniBudgetCards } from '../../data/stores/miniBudgetCards';
import { useLimitSummaries, useWarningLevels } from '../../data/stores/useLimitSummaries';
import { getLimitStatus } from '../../functions/getLimitStatus';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { formatShortDate } from '../../functions/formatShortDate';
import { PeriodLimitSheet, type LimitSheetAllowance } from '../PeriodLimitSheet';
import { useMonthlyPlan } from '../../data/stores/monthlyPlan';
import { allowanceMonthStartId, paycheckFor } from '../../functions/monthlyAllowances';
import { ShortfallBanner } from './ShortfallBanner';
import { MoveAllowanceFundingSheet } from '../MoveAllowanceFundingSheet';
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
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const settingsStatus = useSettingsStore((state) => state.status);
  const [isConfirmingStart, setIsConfirmingStart] = useState(false);
  const [startPeriodId, setStartPeriodId] = useState<string | null>(null);
  const [isSavingStart, setIsSavingStart] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startPeriods = useMemo(
    () =>
      Object.values(periodsById)
        .filter((period) => !period.deleted && period.startDate <= today)
        .sort((a, b) => b.startDate.localeCompare(a.startDate) || a.id.localeCompare(b.id)),
    [periodsById, today],
  );
  const openBudgetStart = () => {
    setStartPeriodId(startPeriods.some((period) => period.id === periodId) ? periodId : null);
    setStartError(null);
    setIsConfirmingStart(true);
  };
  const confirmBudgetStart = async () => {
    const selected = startPeriodId ? usePayPeriodsStore.getState().byId[startPeriodId] : undefined;
    if (!selected || selected.deleted || selected.startDate > today) {
      setStartError('Choose an available past or current paycheck.');
      return;
    }
    setIsSavingStart(true);
    setStartError(null);
    try {
      await useSettingsStore.getState().save({ id: 'budgetStartDate', value: selected.startDate });
      setIsConfirmingStart(false);
    } catch (cause) {
      setStartError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Could not save the budget start. Try again.',
      );
    } finally {
      setIsSavingStart(false);
    }
  };
  const [limitAllowance, setLimitAllowance] = useState<LimitSheetAllowance | null>(null);
  const [isMovingFunding, setIsMovingFunding] = useState(false);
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
            firstPeriodId:
              summary.fundingMonthStartId ??
              allowanceMonthStartId(plan.periods, periodId, paycheckFor(plan, summary.allowanceId)),
          }
        : undefined,
    });

  return (
    <>
      <ShortfallBanner periodId={periodId} today={today} onConfirmBudgetStart={openBudgetStart} />
      <section className="allowances-tab__section" aria-labelledby="limits-heading">
        <h2 id="limits-heading">Everyday spending</h2>
        <Button variant="secondary" onPress={() => setIsMovingFunding(true)}>
          Move allowance funding
        </Button>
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
                note={row.summary.fundingNote}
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
            {miniBudgets.map(
              ({ allowanceId, name, summary, reserveCents, directCents, issues, snapshotDate }) => (
                <LimitCard
                  key={allowanceId}
                  summary={{
                    allowanceId,
                    allowanceName: name,
                    limitCents: summary.targetCents === null ? null : summary.totalCents,
                    usedCents: summary.spentCents,
                  }}
                  status={
                    issues.length > 0 || summary.targetCents === null
                      ? 'info'
                      : getLimitStatus(summary.spentCents, summary.totalCents, levels)
                  }
                  note={
                    issues.length > 0
                      ? 'Needs your choice — review source availability'
                      : `Mini budget · ${summary.targetCents === null ? 'Target not set' : `${formatMoney(summary.plannedCents)} planned`} · ${formatMoney(reserveCents)} reserved at paycheck end${today < snapshotDate ? ' (forecast)' : ''} · ${formatMoney(directCents)} paid from this paycheck`
                  }
                  pressLabel={`Open ${name}`}
                  onPress={() => navigate(`/allowances/${allowanceId}`)}
                />
              ),
            )}
          </ul>
        </section>
      )}
      <PeriodLimitSheet
        allowance={limitAllowance}
        periodId={periodId}
        periodLabel={periodLabel}
        today={today}
        onClose={() => setLimitAllowance(null)}
      />
      {isMovingFunding && (
        <MoveAllowanceFundingSheet
          periodId={periodId}
          today={today}
          onClose={() => setIsMovingFunding(false)}
        />
      )}
      <BottomSheet
        title="Confirm budget start"
        isOpen={isConfirmingStart}
        onOpenChange={(open) => {
          if (!open && !isSavingStart) setIsConfirmingStart(false);
        }}
        footer={
          <>
            <Button isDisabled={isSavingStart} onPress={() => setIsConfirmingStart(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              isDisabled={
                isSavingStart ||
                startPeriodId === null ||
                settingsStatus === 'loading' ||
                settingsStatus === 'error'
              }
              onPress={() => void confirmBudgetStart()}
            >
              {isSavingStart ? 'Saving…' : 'Confirm budget start'}
            </Button>
          </>
        }
      >
        <p>
          Earlier imported records stay unchanged. Actual monthly allowance spending in the first
          tracked paycheck counts against it once. No money is assumed to have been reserved before
          tracking started.
        </p>
        <p>
          This confirms allowance history, not a mini-budget amount correction. Your paycheck
          calendar stays unchanged.
        </p>
        <Select
          label="First paycheck tracked"
          value={startPeriodId}
          options={startPeriods.map((period) => ({
            value: period.id,
            label: `${formatShortDate(period.startDate)} paycheck`,
          }))}
          onChange={(id) => {
            setStartPeriodId(id);
            setStartError(null);
          }}
          isDisabled={isSavingStart || settingsStatus === 'loading' || startPeriods.length === 0}
          description={
            startPeriods.length === 0
              ? 'No past or current paychecks are available. Load your paycheck history and try again.'
              : 'Choose when you actually started tracking, even if older records were imported.'
          }
        />
        {settingsStatus === 'loading' && <p role="status">Loading shared settings…</p>}
        {settingsStatus === 'error' && (
          <p role="alert">Shared settings could not be read. Reopen this paycheck and try again.</p>
        )}
        {startError && <p role="alert">{startError}</p>}
        {isSavingStart && <p role="status">Saving budget start…</p>}
      </BottomSheet>
    </>
  );
}
