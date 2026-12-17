import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { useSpendingLimitsStore } from '../../data/stores/entityStores';
import { saveSpendingLimit } from '../../data/stores/spendingActions';
import { formatMoney } from '../../functions/formatMoney';
import './PeriodLimitSheet.css';

export interface LimitSheetAllowance {
  id: string;
  name: string;
  /** Set for monthly allowances: the change applies to this whole month. */
  month?: { label: string; firstPeriodId: string } | undefined;
}

export interface PeriodLimitSheetProps {
  /** The allowance to change; null keeps the sheet closed. */
  allowance: LimitSheetAllowance | null;
  periodId: string;
  /** Start date of the paycheck, e.g. "Dec 18". */
  periodLabel: string;
  onClose: () => void;
}

/**
 * Changes how much one allowance gets for one paycheck (or one month, for monthly allowances),
 * without touching the usual amount. Skipping saves $0 for just that paycheck or month.
 */
export function PeriodLimitSheet({
  allowance,
  periodId,
  periodLabel,
  onClose,
}: PeriodLimitSheetProps) {
  return (
    <BottomSheet
      title={allowance ? allowance.name : ''}
      isOpen={allowance !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {allowance && (
        <PeriodLimitForm
          key={`${allowance.id}-${periodId}`}
          allowance={allowance}
          periodId={periodId}
          periodLabel={periodLabel}
          onClose={onClose}
        />
      )}
    </BottomSheet>
  );
}

function useLimitAmount(allowanceId: string, periodId: string | null): number | null {
  return useSpendingLimitsStore(
    (state) =>
      Object.values(state.byId).find(
        (row) => !row.deleted && row.allowanceId === allowanceId && row.periodId === periodId,
      )?.amountCents ?? null,
  );
}

function PeriodLimitForm({
  allowance,
  periodId,
  periodLabel,
  onClose,
}: Omit<PeriodLimitSheetProps, 'allowance'> & { allowance: LimitSheetAllowance }) {
  const { month } = allowance;
  const targetPeriodId = month?.firstPeriodId ?? periodId;
  const usual = useLimitAmount(allowance.id, null);
  const own = useLimitAmount(allowance.id, targetPeriodId);
  const [amount, setAmount] = useState<number | null>(own ?? usual);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (next: number | null) => {
    setIsSaving(true);
    setError(null);
    try {
      await saveSpendingLimit(allowance.id, targetPeriodId, next === usual ? null : next);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The amount could not be saved. Try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="period-limit-sheet">
      <p className="period-limit-sheet__hint">
        {month
          ? `Only changes ${month.label}. To change every month, use Allowances.`
          : `Only changes the ${periodLabel} paycheck. To change every paycheck, use Allowances.`}
      </p>
      <MoneyField
        label={month ? `${allowance.name} in ${month.label}` : `${allowance.name} this paycheck`}
        valueCents={amount}
        onChange={setAmount}
        description={
          usual === null
            ? 'No usual amount set'
            : `Usually ${formatMoney(usual)}${month ? ' a month' : ''}`
        }
      />
      <div className="period-limit-sheet__actions">
        {error && <p role="alert">{error}</p>}
        <Button
          variant="primary"
          isFullWidth
          isDisabled={isSaving}
          onPress={() => void save(amount)}
        >
          Save
        </Button>
        {(own ?? usual) !== 0 && (
          <Button variant="secondary" isFullWidth onPress={() => void save(0)}>
            {month ? `Skip ${month.label}` : 'Skip this paycheck'}
          </Button>
        )}
        {own !== null && usual !== null && (
          <Button variant="secondary" isFullWidth onPress={() => void save(null)}>
            Use usual amount
          </Button>
        )}
        <Button variant="quiet" isFullWidth onPress={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
