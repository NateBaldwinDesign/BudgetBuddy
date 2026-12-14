import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Select } from '../../components/Select';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { Bill, Debt, Schedule } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { latestSafePayDate } from '../../functions/latestSafePayDate';
import { listScheduleDates } from '../../functions/listScheduleDates';
import { toWebLink } from '../../functions/toWebLink';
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
  | 'paymentUrl'
>;

export type DebtFormValues = Pick<
  Debt,
  | 'name'
  | 'amountKind'
  | 'schedule'
  | 'autoPay'
  | 'graceDays'
  | 'notes'
  | 'paymentUrl'
  | 'balanceCents'
  | 'aprPercent'
  | 'minimumPaymentCents'
  | 'plannedPaymentCents'
>;

interface SharedProps {
  /** Categories to pick from. Bills only; debts don't ask for one. */
  categories?: readonly { id: string; name: string }[];
  /** Today, used as the starting date. */
  today: string;
  submitLabel?: string;
  onCancel?: () => void;
  onDelete?: () => void;
}

interface BillModeProps extends SharedProps {
  kind?: 'bill';
  initialValues?: Partial<BillFormValues>;
  onSubmit: (values: BillFormValues) => void;
  /** A short form for a bill due once: name, amount, due date, category, and auto-pay. */
  isOneTime?: boolean;
}

/**
 * Debt mode: adds balance, interest rate, and minimum payment; the amount is the planned payment.
 * Debts don't ask for a category (categories are for bills).
 */
interface DebtModeProps extends SharedProps {
  kind: 'debt';
  initialValues?: Partial<DebtFormValues>;
  onSubmit: (values: DebtFormValues) => void;
}

export type BillFormProps = BillModeProps | DebtModeProps;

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

function parseRate(text: string): number | null {
  const rate = Number(text.trim());
  return text.trim() && Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
}

/**
 * Add or edit a bill or planned expense: amount, category, schedule, auto-pay, and grace days.
 * With `kind="debt"` it edits a debt instead.
 */
export function BillForm(props: BillFormProps) {
  const { today, submitLabel = 'Save', onCancel, onDelete } = props;
  const isDebt = props.kind === 'debt';
  const categories = isDebt ? [] : (props.categories ?? []);
  const isOneTime = props.kind !== 'debt' && props.isOneTime === true;
  const billValues: Partial<BillFormValues> =
    props.kind === 'debt' ? {} : (props.initialValues ?? {});
  const debtValues: Partial<DebtFormValues> =
    props.kind === 'debt' ? (props.initialValues ?? {}) : {};
  const initialValues = props.initialValues;
  const [type, setType] = useState<Bill['type']>(billValues.type ?? 'bill');
  const [name, setName] = useState(initialValues?.name ?? '');
  const [amountCents, setAmountCents] = useState<number | null>(
    (isDebt ? debtValues.plannedPaymentCents : billValues.amountCents) ?? null,
  );
  const [balanceCents, setBalanceCents] = useState<number | null>(debtValues.balanceCents ?? null);
  const [rateText, setRateText] = useState(
    debtValues.aprPercent === undefined ? '' : String(debtValues.aprPercent),
  );
  const [minimumCents, setMinimumCents] = useState<number | null>(
    debtValues.minimumPaymentCents ?? null,
  );
  const [isEstimated, setIsEstimated] = useState(initialValues?.amountKind === 'estimated');
  const [categoryId, setCategoryId] = useState(billValues.categoryId ?? categories[0]?.id ?? '');
  const [schedule, setSchedule] = useState<Schedule>(
    initialValues?.schedule ??
      (isOneTime
        ? { kind: 'once', date: today }
        : { kind: 'monthlyOnDay', day: Number(today.slice(8, 10)) }),
  );
  const [autoPay, setAutoPay] = useState(initialValues?.autoPay ?? false);
  const [graceDays, setGraceDays] = useState(initialValues?.graceDays ?? 0);
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [paymentText, setPaymentText] = useState(initialValues?.paymentUrl ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const nameError = name.trim() ? undefined : `Give this ${isDebt ? 'debt' : 'bill'} a name`;
  const amountError =
    amountCents === null
      ? 'Enter an amount'
      : isDebt && minimumCents !== null && amountCents < minimumCents
        ? `Planned payment is less than the minimum (${formatMoney(minimumCents)})`
        : undefined;
  const aprPercent = parseRate(rateText);
  const debtErrors = {
    balance: balanceCents === null ? 'Enter the balance owed' : undefined,
    rate: aprPercent === null ? 'Enter a rate from 0 to 100' : undefined,
    minimum: minimumCents === null ? 'Enter the minimum payment' : undefined,
  };
  const hasDebtError = isDebt && Object.values(debtErrors).some(Boolean);
  const paymentUrl = paymentText.trim() ? toWebLink(paymentText) : '';
  const paymentError = paymentUrl === null ? 'Enter a web address, like example.com' : undefined;
  const categoryError =
    isDebt || categoryId ? undefined : 'Add a category first (More → Categories)';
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
    if (
      nameError ||
      amountError ||
      categoryError ||
      paymentError ||
      hasDebtError ||
      amountCents === null ||
      paymentUrl === null
    ) {
      setShowErrors(true);
      return;
    }
    const shared = {
      name: name.trim(),
      schedule,
      autoPay,
      graceDays,
      notes: notes.trim(),
      paymentUrl,
    };
    if (props.kind === 'debt') {
      props.onSubmit({
        ...shared,
        amountKind: 'fixed',
        balanceCents: balanceCents ?? 0,
        aprPercent: aprPercent ?? 0,
        minimumPaymentCents: minimumCents ?? 0,
        plannedPaymentCents: amountCents,
      });
      return;
    }
    props.onSubmit({
      type,
      name: name.trim(),
      amountCents,
      amountKind: isEstimated ? 'estimated' : 'fixed',
      categoryId,
      schedule,
      autoPay,
      graceDays,
      notes: notes.trim(),
      paymentUrl,
    });
  };

  return (
    <form className="bill-form" onSubmit={handleSubmit} noValidate>
      {!isDebt && !isOneTime && (
        <ChoiceGroup label="Type" options={TYPE_OPTIONS} value={type} onChange={changeType} />
      )}
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        placeholder={isDebt ? 'Car loan' : type === 'bill' ? 'Internet' : 'Christmas gifts'}
        errorMessage={showErrors ? nameError : undefined}
      />
      {isDebt && (
        <>
          <MoneyField
            label="Balance owed"
            valueCents={balanceCents}
            onChange={setBalanceCents}
            errorMessage={showErrors ? debtErrors.balance : undefined}
          />
          <TextField
            label="Interest rate (APR %)"
            value={rateText}
            onChange={setRateText}
            inputMode="decimal"
            placeholder="6.5"
            errorMessage={showErrors ? debtErrors.rate : undefined}
          />
          <MoneyField
            label="Minimum payment"
            valueCents={minimumCents}
            onChange={setMinimumCents}
            errorMessage={showErrors ? debtErrors.minimum : undefined}
          />
        </>
      )}
      <div className="bill-form__group">
        <MoneyField
          label={isDebt ? 'Planned payment' : 'Amount'}
          description={
            isDebt ? 'What you plan to pay each time. Can be more than the minimum.' : undefined
          }
          valueCents={amountCents}
          onChange={setAmountCents}
          errorMessage={showErrors ? amountError : undefined}
        />
        {!isDebt && !isOneTime && (
          <Switch
            label="This amount changes each time (estimated)"
            isSelected={isEstimated}
            onChange={setIsEstimated}
          />
        )}
      </div>
      {!isDebt && (
        <Select
          label="Category"
          options={categories.map((category) => ({ value: category.id, label: category.name }))}
          value={categoryId}
          onChange={changeCategory}
          errorMessage={showErrors ? categoryError : undefined}
        />
      )}
      {isOneTime && schedule.kind === 'once' ? (
        <DateField
          label="Due date"
          value={schedule.date}
          onChange={(date) => date && setSchedule({ kind: 'once', date })}
        />
      ) : (
        <SchedulePicker value={schedule} onChange={setSchedule} fallbackDate={today} />
      )}
      <Switch label="Auto-pay" isSelected={autoPay} onChange={setAutoPay} />
      {!isOneTime && (
        <>
          <Select
            label="Grace period"
            options={graceOptions}
            value={String(graceDays)}
            onChange={(value) => setGraceDays(Number(value))}
            description={graceExample(schedule, graceDays, today)}
          />
          <TextField
            label="Payment website (optional)"
            value={paymentText}
            onChange={setPaymentText}
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="example.com/pay"
            description="Where you log in to pay. Just the address — never a password."
            errorMessage={showErrors ? paymentError : undefined}
          />
          <TextField label="Notes (optional)" value={notes} onChange={setNotes} isMultiline />
        </>
      )}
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
