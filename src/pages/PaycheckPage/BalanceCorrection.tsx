import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import { saveBalanceCorrection } from '../../data/stores/balanceCorrectionActions';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import { formatMoney } from '../../functions/formatMoney';

type Direction = 'more' | 'less';

const DIRECTION_OPTIONS = [
  { value: 'less', label: 'Less than expected' },
  { value: 'more', label: 'More than expected' },
] as const;

function describeCorrection(cents: number): string {
  if (cents === 0) return 'None';
  return `${formatMoney(Math.abs(cents))} ${cents > 0 ? 'more' : 'less'}`;
}

function CorrectionSheet({
  periodId,
  cents,
  onClose,
}: {
  periodId: string;
  cents: number;
  onClose: () => void;
}) {
  const [direction, setDirection] = useState<Direction>(cents > 0 ? 'more' : 'less');
  const [amount, setAmount] = useState<number | null>(cents === 0 ? null : Math.abs(cents));

  const save = (value: number | null) => {
    void saveBalanceCorrection(periodId, value);
    onClose();
  };

  return (
    <BottomSheet
      title="Balance correction"
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      footer={
        <>
          <Button
            variant="primary"
            isFullWidth
            onPress={() => save(amount && (direction === 'more' ? amount : -amount))}
          >
            Save
          </Button>
          {cents !== 0 && (
            <Button variant="quiet" isFullWidth onPress={() => save(null)}>
              Remove correction
            </Button>
          )}
        </>
      }
    >
      <div className="paycheck-page__form">
        <p>
          If the bank shows a different amount than we expect, enter the difference. It changes
          what’s left in this paycheck and carries into the ones after it.
        </p>
        <ChoiceGroup
          label="We have"
          options={DIRECTION_OPTIONS}
          value={direction}
          onChange={setDirection}
        />
        <MoneyField label="Amount" valueCents={amount} onChange={setAmount} />
      </div>
    </BottomSheet>
  );
}

/** A small row to correct this paycheck when the real balance doesn't match ours. */
export function BalanceCorrection({ periodId }: { periodId: string }) {
  const cents = usePayPeriodsStore((state) => state.byId[periodId]?.balanceCorrectionCents ?? 0);
  const [isEditing, setIsEditing] = useState(false);
  return (
    <section className="balance-correction" aria-label="Balance correction">
      <span className="balance-correction__label">Balance correction</span>
      <span className="balance-correction__amount">{describeCorrection(cents)}</span>
      <Button variant="quiet" onPress={() => setIsEditing(true)}>
        {cents === 0 ? 'Apply correction' : 'Edit correction'}
      </Button>
      {isEditing && (
        <CorrectionSheet periodId={periodId} cents={cents} onClose={() => setIsEditing(false)} />
      )}
    </section>
  );
}
