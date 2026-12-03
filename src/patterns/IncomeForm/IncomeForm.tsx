import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Select } from '../../components/Select';
import { TextField } from '../../components/TextField';
import type { IncomeSourceKind, Schedule } from '../../data/schemas';
import { INCOME_SOURCE_OPTIONS } from '../../functions/incomeSourceLabels';
import { SchedulePicker } from '../SchedulePicker';
import './IncomeForm.css';

export interface IncomeFormValues {
  name: string;
  source: IncomeSourceKind;
  amountCents: number;
  /** Recurring income only. */
  schedule: Schedule;
  /** One-off income only. */
  date: string;
  notes: string;
}

export interface IncomeFormProps {
  /** "recurring" sets a schedule; "oneOff" is a single payment on one date. */
  mode: 'recurring' | 'oneOff';
  initialValues?: Partial<IncomeFormValues>;
  /** Today, used as the starting date. */
  today: string;
  submitLabel?: string;
  onSubmit: (values: IncomeFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

/** Add or edit income: a recurring source with a schedule, or a one-off payment. */
export function IncomeForm({
  mode,
  initialValues,
  today,
  submitLabel = 'Save',
  onSubmit,
  onCancel,
  onDelete,
}: IncomeFormProps) {
  const [name, setName] = useState(initialValues?.name ?? '');
  const [source, setSource] = useState<IncomeSourceKind>(
    initialValues?.source ?? (mode === 'recurring' ? 'paycheck' : 'other'),
  );
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  const [schedule, setSchedule] = useState<Schedule>(
    initialValues?.schedule ?? { kind: 'interval', every: 2, unit: 'week', startDate: today },
  );
  const [date, setDate] = useState(initialValues?.date ?? today);
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const nameError = name.trim() ? undefined : 'Give this income a name';
  const amountError = amountCents === null ? 'Enter an amount' : undefined;
  const dateError = mode === 'oneOff' && !date ? 'Pick a date' : undefined;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (nameError || amountError || dateError || amountCents === null) {
      setShowErrors(true);
      return;
    }
    onSubmit({ name: name.trim(), source, amountCents, schedule, date, notes: notes.trim() });
  };

  return (
    <form className="income-form" onSubmit={handleSubmit} noValidate>
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        placeholder={mode === 'recurring' ? 'Nate’s paycheck' : 'Bake sale'}
        errorMessage={showErrors ? nameError : undefined}
      />
      <Select label="Type" options={INCOME_SOURCE_OPTIONS} value={source} onChange={setSource} />
      <MoneyField
        label={mode === 'recurring' ? 'Usual amount' : 'Amount'}
        valueCents={amountCents}
        onChange={setAmountCents}
        errorMessage={showErrors ? amountError : undefined}
      />
      {mode === 'recurring' ? (
        <SchedulePicker value={schedule} onChange={setSchedule} fallbackDate={today} />
      ) : (
        <DateField
          label="Date received"
          value={date}
          onChange={setDate}
          errorMessage={showErrors ? dateError : undefined}
        />
      )}
      <TextField label="Notes (optional)" value={notes} onChange={setNotes} />
      <div className="income-form__actions">
        <Button type="submit" variant="primary" isFullWidth>
          {submitLabel}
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
