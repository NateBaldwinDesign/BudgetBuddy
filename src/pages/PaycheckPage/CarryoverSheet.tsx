import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import type { Carryover } from '../../functions/calculateCarryovers';
import { formatMoney } from '../../functions/formatMoney';
import { saveCarryoverCorrection } from '../../data/stores/carryoverActions';

/** Lets us type the real amount left from the last paycheck, replacing our estimate. */
export function CarryoverSheet({
  periodId,
  carryover,
  onClose,
}: {
  periodId: string;
  carryover: Carryover;
  onClose: () => void;
}) {
  const [cents, setCents] = useState<number | null>(carryover.cents);

  const save = (value: number | null) => {
    void saveCarryoverCorrection(periodId, value);
    onClose();
  };

  return (
    <BottomSheet
      title="From last paycheck"
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      footer={
        <>
          <Button variant="primary" isFullWidth onPress={() => save(cents ?? 0)}>
            Save
          </Button>
          {carryover.isCorrected && (
            <Button variant="quiet" isFullWidth onPress={() => save(null)}>
              Use our estimate
            </Button>
          )}
        </>
      }
    >
      <div className="paycheck-page__form">
        <p>
          We estimated {formatMoney(carryover.calculatedCents)} from what came in and went out last
          paycheck. If the real amount is different, type it here. Later paychecks build on this
          number.
        </p>
        <MoneyField
          label="Amount from last paycheck"
          description="Tap “Make negative” if you were short."
          valueCents={cents}
          onChange={setCents}
          allowNegative
        />
      </div>
    </BottomSheet>
  );
}
