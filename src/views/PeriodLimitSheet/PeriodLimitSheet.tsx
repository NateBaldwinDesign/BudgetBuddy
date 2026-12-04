import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { useSpendingLimitsStore } from '../../data/stores/entityStores';
import { saveSpendingLimit } from '../../data/stores/spendingActions';
import { formatMoney } from '../../functions/formatMoney';
import './PeriodLimitSheet.css';

export interface PeriodLimitSheetProps {
  /** The category to change; null keeps the sheet closed. */
  category: { id: string; name: string } | null;
  periodId: string;
  /** Start date of the paycheck, e.g. "Dec 18". */
  periodLabel: string;
  onClose: () => void;
}

/** Changes how much one category gets for one paycheck, without touching the usual amount. */
export function PeriodLimitSheet({
  category,
  periodId,
  periodLabel,
  onClose,
}: PeriodLimitSheetProps) {
  return (
    <BottomSheet
      title={category ? category.name : ''}
      isOpen={category !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {category && (
        <PeriodLimitForm
          key={`${category.id}-${periodId}`}
          category={category}
          periodId={periodId}
          periodLabel={periodLabel}
          onClose={onClose}
        />
      )}
    </BottomSheet>
  );
}

function useLimitAmount(categoryId: string, periodId: string | null): number | null {
  return useSpendingLimitsStore(
    (state) =>
      Object.values(state.byId).find(
        (row) => !row.deleted && row.categoryId === categoryId && row.periodId === periodId,
      )?.amountCents ?? null,
  );
}

function PeriodLimitForm({
  category,
  periodId,
  periodLabel,
  onClose,
}: Omit<PeriodLimitSheetProps, 'category'> & { category: { id: string; name: string } }) {
  const usual = useLimitAmount(category.id, null);
  const own = useLimitAmount(category.id, periodId);
  const [amount, setAmount] = useState<number | null>(own ?? usual);

  const save = async (next: number | null) => {
    await saveSpendingLimit(category.id, periodId, next === usual ? null : next);
    onClose();
  };

  return (
    <div className="period-limit-sheet">
      <p className="period-limit-sheet__hint">
        Only changes the {periodLabel} paycheck. To change every paycheck, use Allowances.
      </p>
      <MoneyField
        label={`${category.name} this paycheck`}
        valueCents={amount}
        onChange={setAmount}
        description={usual === null ? 'No usual amount set' : `Usually ${formatMoney(usual)}`}
      />
      <div className="period-limit-sheet__actions">
        <Button variant="primary" isFullWidth onPress={() => void save(amount)}>
          Save
        </Button>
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
