import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import type { IncomeEntry } from '../../data/schemas';
import { useIncomeEntriesStore } from '../../data/stores/entityStores';
import { editIncomePayment } from '../../data/stores/payPeriodActions';
import './IncomePaymentSheet.css';

export interface IncomePaymentSheetProps {
  entry: IncomeEntry | null;
  /** Opens marked received with this amount, e.g. from the bank. The date stays as it is. */
  receivedCents?: number;
  onClose: () => void;
}

/** Edit one income payment (date, amount, received) without changing its schedule. */
export function IncomePaymentSheet({ entry, receivedCents, onClose }: IncomePaymentSheetProps) {
  return (
    <BottomSheet
      title={entry ? entry.name : 'Income'}
      isOpen={entry !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {entry && (
        <IncomePaymentForm
          key={entry.id}
          entry={entry}
          receivedCents={receivedCents}
          onClose={onClose}
        />
      )}
    </BottomSheet>
  );
}

function IncomePaymentForm({
  entry,
  receivedCents,
  onClose,
}: IncomePaymentSheetProps & { entry: IncomeEntry }) {
  const [date, setDate] = useState(entry.date);
  const [amountCents, setAmountCents] = useState<number | null>(
    receivedCents ?? entry.actualCents ?? entry.expectedCents,
  );
  const [isReceived, setIsReceived] = useState(entry.isReceived || receivedCents !== undefined);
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
    <div className="income-payment-sheet">
      {entry.sourceId && (
        <p className="income-payment-sheet__hint">Changes apply to this payment only.</p>
      )}
      <DateField label="Date" value={date} onChange={setDate} />
      <MoneyField
        label={isReceived ? 'Amount received' : 'Expected amount'}
        valueCents={amountCents}
        onChange={setAmountCents}
      />
      <Switch label="Received" isSelected={isReceived} onChange={setIsReceived} />
      {error && (
        <p className="income-payment-sheet__error" role="alert">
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
