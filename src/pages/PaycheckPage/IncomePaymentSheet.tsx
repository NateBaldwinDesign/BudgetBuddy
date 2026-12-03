import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import type { IncomeEntry } from '../../data/schemas';
import { useIncomeEntriesStore } from '../../data/stores/entityStores';
import { editIncomePayment } from '../../data/stores/payPeriodActions';

export interface IncomePaymentSheetProps {
  entry: IncomeEntry | null;
  onClose: () => void;
}

/** Edit one income payment (date, amount, received) without changing its schedule. */
export function IncomePaymentSheet({ entry, onClose }: IncomePaymentSheetProps) {
  return (
    <BottomSheet
      title={entry ? entry.name : 'Income'}
      isOpen={entry !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {entry && <IncomePaymentForm key={entry.id} entry={entry} onClose={onClose} />}
    </BottomSheet>
  );
}

function IncomePaymentForm({ entry, onClose }: { entry: IncomeEntry; onClose: () => void }) {
  const [date, setDate] = useState(entry.date);
  const [amountCents, setAmountCents] = useState<number | null>(
    entry.actualCents ?? entry.expectedCents,
  );
  const [isReceived, setIsReceived] = useState(entry.isReceived);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (amountCents === null || !date) {
      setError('Enter a date and an amount.');
      return;
    }
    setIsSaving(true);
    const problem = await editIncomePayment(entry.id, { date, amountCents, isReceived });
    setIsSaving(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <div className="paycheck-page__sheet">
      {entry.sourceId && <p className="paycheck-page__hint">Changes apply to this payment only.</p>}
      <DateField label="Date" value={date} onChange={setDate} />
      <MoneyField
        label={isReceived ? 'Amount received' : 'Expected amount'}
        valueCents={amountCents}
        onChange={setAmountCents}
      />
      <Switch label="Received" isSelected={isReceived} onChange={setIsReceived} />
      {error && (
        <p className="paycheck-page__error" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" isFullWidth isPending={isSaving} onPress={() => void handleSave()}>
        Save
      </Button>
      <Button variant="quiet" isFullWidth onPress={onClose}>
        Cancel
      </Button>
      {!entry.sourceId && (
        <Button
          variant="danger"
          isFullWidth
          onPress={() => {
            void useIncomeEntriesStore.getState().remove(entry.id);
            onClose();
          }}
        >
          Delete
        </Button>
      )}
    </div>
  );
}
