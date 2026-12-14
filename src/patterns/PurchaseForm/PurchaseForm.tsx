import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ComboField } from '../../components/ComboField';
import { DateField } from '../../components/DateField';
import { FilterChips } from '../../components/FilterChips';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import { matchMerchants } from '../../functions/matchMerchants';
import type { PlainDate } from '../../functions/plainDate';
import './PurchaseForm.css';

export interface PurchaseFormValues {
  amountCents: number;
  /** null = an unassigned expense. */
  allowanceId: string | null;
  date: PlainDate;
  /** Where it was bought; blank = not filled in. */
  merchant: string;
  note: string;
}

/** Chip id for "no allowance"; never a real allowance id. */
const UNASSIGNED = '__unassigned';

export interface PurchaseFormProps {
  /** In the order to show them (most-used first). */
  allowances: readonly { id: string; name: string }[];
  /** Merchants used before, most used first, for suggestions. */
  merchants?: readonly string[];
  initialValues?: PurchaseFormValues;
  today: PlainDate;
  /** A problem from saving, e.g. a date outside every pay period. */
  errorMessage?: string | null;
  onSubmit: (values: PurchaseFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

/** Log or edit a purchase: amount, allowance, where (optional), a note (optional), and the date. */
export function PurchaseForm({
  allowances,
  merchants = [],
  initialValues,
  today,
  errorMessage,
  onSubmit,
  onCancel,
  onDelete,
}: PurchaseFormProps) {
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  // null = nothing picked yet; UNASSIGNED = picked "Unassigned".
  const [allowanceId, setAllowanceId] = useState<string | null>(
    initialValues ? (initialValues.allowanceId ?? UNASSIGNED) : null,
  );
  const [merchant, setMerchant] = useState(initialValues?.merchant ?? '');
  const [note, setNote] = useState(initialValues?.note ?? '');
  const [date, setDate] = useState(initialValues?.date ?? today);
  const [showErrors, setShowErrors] = useState(false);

  const amountError = amountCents === null ? 'Enter an amount' : undefined;
  const allowanceError = allowanceId === null ? 'Pick an allowance' : undefined;
  const dateError = date ? undefined : 'Pick a date';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (amountCents === null || allowanceId === null || dateError) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      amountCents,
      allowanceId: allowanceId === UNASSIGNED ? null : allowanceId,
      date,
      merchant: merchant.trim(),
      note: note.trim(),
    });
  };

  return (
    <form className="purchase-form" onSubmit={handleSubmit} noValidate>
      <MoneyField
        label="Amount"
        valueCents={amountCents}
        onChange={setAmountCents}
        errorMessage={showErrors ? amountError : undefined}
      />
      <div className="purchase-form__allowance">
        <FilterChips
          label="Allowance"
          isLabelVisible
          options={[
            ...allowances.map((allowance) => ({ id: allowance.id, label: allowance.name })),
            { id: UNASSIGNED, label: 'Unassigned' },
          ]}
          value={allowanceId}
          onChange={setAllowanceId}
        />
        {showErrors && allowanceError && <p className="purchase-form__error">{allowanceError}</p>}
      </div>
      <ComboField
        label="Where (optional)"
        value={merchant}
        onChange={setMerchant}
        options={merchants}
        suggestions={matchMerchants(merchants, merchant)}
        placeholder="Costco"
      />
      <TextField
        label="Note (optional)"
        value={note}
        onChange={setNote}
        placeholder="Birthday gift"
      />
      <DateField
        label="Date"
        value={date}
        onChange={setDate}
        errorMessage={showErrors ? dateError : undefined}
      />
      {errorMessage && (
        <p className="purchase-form__error" role="alert">
          {errorMessage}
        </p>
      )}
      <div className="purchase-form__actions">
        <Button type="submit" variant="primary" isFullWidth>
          Save purchase
        </Button>
        {onCancel && (
          <Button variant="quiet" isFullWidth onPress={onCancel}>
            Cancel
          </Button>
        )}
        {onDelete && (
          <Button variant="danger" isFullWidth onPress={onDelete}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
