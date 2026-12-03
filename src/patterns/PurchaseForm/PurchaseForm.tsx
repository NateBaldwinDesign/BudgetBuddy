import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { FilterChips } from '../../components/FilterChips';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { PlainDate } from '../../functions/plainDate';
import './PurchaseForm.css';

export interface PurchaseFormValues {
  amountCents: number;
  categoryId: string;
  date: PlainDate;
  note: string;
}

export interface PurchaseFormProps {
  /** In the order to show them (most-used first). */
  categories: readonly { id: string; name: string }[];
  initialValues?: PurchaseFormValues;
  today: PlainDate;
  /** A problem from saving, e.g. a date outside every pay period. */
  errorMessage?: string | null;
  onSubmit: (values: PurchaseFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

/** Log or edit a purchase: amount first, then category, an optional note, and the date. */
export function PurchaseForm({
  categories,
  initialValues,
  today,
  errorMessage,
  onSubmit,
  onCancel,
  onDelete,
}: PurchaseFormProps) {
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(initialValues?.categoryId ?? null);
  const [note, setNote] = useState(initialValues?.note ?? '');
  const [date, setDate] = useState(initialValues?.date ?? today);
  const [showErrors, setShowErrors] = useState(false);

  const amountError = amountCents === null ? 'Enter an amount' : undefined;
  const categoryError = categoryId === null ? 'Pick a category' : undefined;
  const dateError = date ? undefined : 'Pick a date';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (amountCents === null || categoryId === null || dateError) {
      setShowErrors(true);
      return;
    }
    onSubmit({ amountCents, categoryId, date, note: note.trim() });
  };

  return (
    <form className="purchase-form" onSubmit={handleSubmit} noValidate>
      <MoneyField
        label="Amount"
        valueCents={amountCents}
        onChange={setAmountCents}
        errorMessage={showErrors ? amountError : undefined}
      />
      <div className="purchase-form__category">
        <FilterChips
          label="Category"
          isLabelVisible
          options={categories.map((category) => ({ id: category.id, label: category.name }))}
          value={categoryId}
          onChange={setCategoryId}
        />
        {showErrors && categoryError && <p className="purchase-form__error">{categoryError}</p>}
      </div>
      <TextField label="Note (optional)" value={note} onChange={setNote} placeholder="Costco" />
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
