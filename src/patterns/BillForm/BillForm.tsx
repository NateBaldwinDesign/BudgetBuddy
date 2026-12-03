import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import { Select } from '../../components/Select';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { Bill, Schedule } from '../../data/schemas';
import { formatShortDate } from '../../functions/formatShortDate';
import { latestSafePayDate } from '../../functions/latestSafePayDate';
import { listScheduleDates } from '../../functions/listScheduleDates';
import { addDays } from '../../functions/plainDate';
import { SchedulePicker } from '../SchedulePicker';
import './BillForm.css';

export type BillFormValues = Pick<
  Bill,
  | 'type'
  | 'name'
  | 'amountCents'
  | 'amountKind'
  | 'categoryId'
  | 'schedule'
  | 'autoPay'
  | 'graceDays'
  | 'notes'
>;

export interface BillFormProps {
  categories: readonly { id: string; name: string }[];
  initialValues?: Partial<BillFormValues>;
  /** Today, used as the starting date. */
  today: string;
  submitLabel?: string;
  onSubmit: (values: BillFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

const TYPE_OPTIONS = [
  { value: 'bill', label: 'Bill' },
  { value: 'plannedExpense', label: 'Planned expense' },
] as const;

const GRACE_DAY_CHOICES = [0, 1, 2, 3, 5, 7, 10, 14, 15, 21, 30];

const graceLabel = (days: number) =>
  days === 0 ? 'None – pay by the due date' : `${days} day${days === 1 ? '' : 's'}`;

function graceExample(schedule: Schedule, graceDays: number, today: string): string | undefined {
  const due = listScheduleDates(schedule, today, addDays(today, 400), null)[0];
  return (
    due &&
    `Due ${formatShortDate(due)} → pay by ${formatShortDate(latestSafePayDate(due, graceDays))}`
  );
}

/** Add or edit a bill or planned expense: amount, category, schedule, auto-pay, and grace days. */
export function BillForm({
  categories,
  initialValues,
  today,
  submitLabel = 'Save',
  onSubmit,
  onCancel,
  onDelete,
}: BillFormProps) {
  const [type, setType] = useState<Bill['type']>(initialValues?.type ?? 'bill');
  const [name, setName] = useState(initialValues?.name ?? '');
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  const [isEstimated, setIsEstimated] = useState(initialValues?.amountKind === 'estimated');
  const [categoryId, setCategoryId] = useState(
    initialValues?.categoryId ?? categories[0]?.id ?? '',
  );
  const [schedule, setSchedule] = useState<Schedule>(
    initialValues?.schedule ?? { kind: 'monthlyOnDay', day: Number(today.slice(8, 10)) },
  );
  const [autoPay, setAutoPay] = useState(initialValues?.autoPay ?? false);
  const [graceDays, setGraceDays] = useState(initialValues?.graceDays ?? 0);
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const nameError = name.trim() ? undefined : 'Give this bill a name';
  const amountError = amountCents === null ? 'Enter an amount' : undefined;
  const categoryError = categoryId ? undefined : 'Add a category first (More → Categories)';
  const graceOptions = [...new Set([...GRACE_DAY_CHOICES, graceDays])]
    .sort((a, b) => a - b)
    .map((days) => ({ value: String(days), label: graceLabel(days) }));

  const changeType = (next: Bill['type']) => {
    setType(next);
    if (next === 'plannedExpense' && !initialValues?.schedule) {
      setSchedule({ kind: 'once', date: today });
    }
  };

  const changeCategory = (next: string) => {
    setCategoryId(next);
    const isTradition = categories.find((category) => category.id === next)?.name === 'Tradition';
    if (type === 'plannedExpense' && isTradition && schedule.kind === 'once') {
      setSchedule({ kind: 'everyFewMonths', months: 12, startDate: schedule.date });
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (nameError || amountError || categoryError || amountCents === null) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      type,
      name: name.trim(),
      amountCents,
      amountKind: isEstimated ? 'estimated' : 'fixed',
      categoryId,
      schedule,
      autoPay,
      graceDays,
      notes: notes.trim(),
    });
  };

  return (
    <form className="bill-form" onSubmit={handleSubmit} noValidate>
      <ChoiceGroup label="Type" options={TYPE_OPTIONS} value={type} onChange={changeType} />
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        placeholder={type === 'bill' ? 'Internet' : 'Christmas gifts'}
        errorMessage={showErrors ? nameError : undefined}
      />
      <div className="bill-form__group">
        <MoneyField
          label="Amount"
          valueCents={amountCents}
          onChange={setAmountCents}
          errorMessage={showErrors ? amountError : undefined}
        />
        <Switch
          label="This amount changes each time (estimated)"
          isSelected={isEstimated}
          onChange={setIsEstimated}
        />
      </div>
      <Select
        label="Category"
        options={categories.map((category) => ({ value: category.id, label: category.name }))}
        value={categoryId}
        onChange={changeCategory}
        errorMessage={showErrors ? categoryError : undefined}
      />
      <SchedulePicker value={schedule} onChange={setSchedule} fallbackDate={today} />
      <Switch label="Auto-pay" isSelected={autoPay} onChange={setAutoPay} />
      <Select
        label="Grace period"
        options={graceOptions}
        value={String(graceDays)}
        onChange={(value) => setGraceDays(Number(value))}
        description={graceExample(schedule, graceDays, today)}
      />
      <TextField label="Notes (optional)" value={notes} onChange={setNotes} isMultiline />
      <div className="bill-form__actions">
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
