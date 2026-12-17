import { useMemo } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { StatusBanner } from '../../components/StatusBanner';
import {
  useAllowances,
  usePayPeriodsStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { applyAllowanceTrims } from '../../data/stores/spendingActions';
import { usePeriodTotals } from '../../data/stores/usePeriodTotals';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { suggestFlexibleTrims } from '../../functions/suggestFlexibleTrims';
import { listLimitsForPeriod } from '../../functions/totalLimitsForPeriod';

export interface ShortfallBannerProps {
  periodId: string;
  today: PlainDate;
  onConfirmBudgetStart?: () => void;
}

/**
 * When bills plus allowances add up to more than the paycheck, suggests trimming flexible
 * allowances (fun money) for this paycheck. Nothing changes until we accept.
 */
export function ShortfallBanner({ periodId, today, onConfirmBudgetStart }: ShortfallBannerProps) {
  const [, navigate] = useLocation();
  const { leftInPaycheckCents, accountingIssues } = usePeriodTotals(periodId);
  const allowances = useAllowances();
  const limits = useSpendingLimitsStore(useShallow((state) => Object.values(state.byId)));
  const hasEnded = usePayPeriodsStore((state) => {
    const period = state.byId[periodId];
    return period ? period.endDate < today : false;
  });

  const flexibleAmounts = useMemo(() => {
    const flexibleIds = new Set(
      allowances
        .filter(
          (allowance) =>
            allowance.flexible && !allowance.archived && allowance.frequency === 'paycheck',
        )
        .map((allowance) => allowance.id),
    );
    return new Map(
      [...listLimitsForPeriod(limits, periodId)].filter(
        ([allowanceId, amount]) => flexibleIds.has(allowanceId) && amount > 0,
      ),
    );
  }, [allowances, limits, periodId]);

  const shortfall = -leftInPaycheckCents;
  const trims = suggestFlexibleTrims(shortfall, flexibleAmounts);
  const needsBudgetStart = accountingIssues?.some((issue) =>
    /tracking|monthly reserve/i.test(issue),
  );
  if (accountingIssues?.length)
    return (
      <StatusBanner
        level="watch"
        title="Needs your choice"
        reasons={accountingIssues}
        message={
          needsBudgetStart
            ? 'Confirm when you started tracking before using this paycheck balance or trimming allowances. Older imported records do not prove an earlier reserve.'
            : 'Review mini-budget source availability before using this paycheck balance or trimming allowances.'
        }
        action={
          <Button
            variant="secondary"
            onPress={
              needsBudgetStart && onConfirmBudgetStart
                ? onConfirmBudgetStart
                : () => navigate('/allowances')
            }
          >
            {needsBudgetStart && onConfirmBudgetStart
              ? 'Confirm budget start'
              : 'Review mini budgets'}
          </Button>
        }
      />
    );
  if (hasEnded || !trims) return null;

  const nameOf = (allowanceId: string) =>
    allowances.find((allowance) => allowance.id === allowanceId)?.name ?? 'Other';
  const changes = [...trims.amounts].filter(
    ([allowanceId, amount]) => amount !== flexibleAmounts.get(allowanceId),
  );
  const reasons = changes.map(
    ([allowanceId, amount]) =>
      `${nameOf(allowanceId)}: ${formatMoney(flexibleAmounts.get(allowanceId) ?? 0)} → ${formatMoney(amount)}`,
  );
  if (changes.length > 0 && trims.stillShortCents > 0) {
    reasons.push(
      `Still ${formatMoney(trims.stillShortCents)} short after that. Try moving a bill or lowering another allowance.`,
    );
  }

  return (
    <StatusBanner
      level="watch"
      title={`This paycheck is ${formatMoney(shortfall)} short`}
      reasons={reasons}
      message="Bills and allowances add up to more than this paycheck. Mark fun-money allowances as flexible and we’ll suggest what to trim."
      action={
        changes.length > 0 ? (
          <Button
            variant="secondary"
            onPress={() => void applyAllowanceTrims(periodId, trims.amounts)}
          >
            Trim flexible allowances
          </Button>
        ) : (
          <Button variant="secondary" onPress={() => navigate('/allowances')}>
            Choose flexible allowances
          </Button>
        )
      }
    />
  );
}
