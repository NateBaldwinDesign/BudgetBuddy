import { useMemo } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { StatusBanner } from '../../components/StatusBanner';
import {
  useCategories,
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
}

/**
 * When bills plus allowances add up to more than the paycheck, suggests trimming flexible
 * allowances (fun money) for this paycheck. Nothing changes until we accept.
 */
export function ShortfallBanner({ periodId, today }: ShortfallBannerProps) {
  const [, navigate] = useLocation();
  const { freeToSpend } = usePeriodTotals(periodId);
  const categories = useCategories();
  const limits = useSpendingLimitsStore(useShallow((state) => Object.values(state.byId)));
  const hasEnded = usePayPeriodsStore((state) => {
    const period = state.byId[periodId];
    return period ? period.endDate < today : false;
  });

  const flexibleAmounts = useMemo(() => {
    const flexibleIds = new Set(
      categories.filter((category) => category.flexible).map((category) => category.id),
    );
    return new Map(
      [...listLimitsForPeriod(limits, periodId)].filter(
        ([categoryId, amount]) => flexibleIds.has(categoryId) && amount > 0,
      ),
    );
  }, [categories, limits, periodId]);

  const shortfall = -freeToSpend;
  const trims = suggestFlexibleTrims(shortfall, flexibleAmounts);
  if (hasEnded || !trims) return null;

  const nameOf = (categoryId: string) =>
    categories.find((category) => category.id === categoryId)?.name ?? 'Other';
  const changes = [...trims.amounts].filter(
    ([categoryId, amount]) => amount !== flexibleAmounts.get(categoryId),
  );
  const reasons = changes.map(
    ([categoryId, amount]) =>
      `${nameOf(categoryId)}: ${formatMoney(flexibleAmounts.get(categoryId) ?? 0)} → ${formatMoney(amount)}`,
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
