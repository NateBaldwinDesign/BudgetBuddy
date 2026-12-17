import { Fragment, useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { ComboField } from '../../components/ComboField';
import { DateField } from '../../components/DateField';
import { formatMoney } from '../../functions/formatMoney';
import { FilterChips } from '../../components/FilterChips';
import { MoneyField } from '../../components/MoneyField';
import { Select, type SelectOption, type SelectOptionGroup } from '../../components/Select';
import { TextField } from '../../components/TextField';
import { matchMerchants } from '../../functions/matchMerchants';
import type { PlainDate } from '../../functions/plainDate';
import { isMiniBudgetOpen } from '../../functions/summarizeMiniBudget';
import { SavingsForm, type SavingsFormValues } from '../SavingsForm';
import './PurchaseForm.css';

export interface PurchaseFormValues {
  amountCents: number;
  /** null = an unassigned expense. */
  allowanceId: string | null;
  /** Mini budgets only: the line it's for; null = "Not planned yet". Left out otherwise. */
  miniBudgetLineId?: string | null;
  date: PlainDate;
  /** Where it was bought; blank = not filled in. */
  merchant: string;
  note: string;
  /** A split purchase: what each part is for. Present only when split (allowanceId is then null). */
  splitParts?: PurchaseFormPart[];
}

export type SavingsTransferFormValues = SavingsFormValues;

/** One part of a split purchase. */
export interface PurchaseFormPart {
  amountCents: number;
  /** null = unassigned. */
  allowanceId: string | null;
  /** Mini budgets only; null = "Not planned yet". */
  miniBudgetLineId?: string | null;
}

interface PartDraft {
  /** A key from the part choices; null = nothing picked yet. */
  choice: string | null;
  /** Ignored for the last part, which gets what's left. */
  amountCents: number | null;
}

/** Chip id for "no allowance"; never a real allowance id. */
const UNASSIGNED = '__unassigned';
/** Line choice for "Not planned yet"; never a real line id. */
const NOT_PLANNED = '__notPlanned';

const choiceKey = (part: Omit<PurchaseFormPart, 'amountCents'>) =>
  part.allowanceId === null
    ? UNASSIGNED
    : part.miniBudgetLineId === undefined
      ? `allowance:${part.allowanceId}`
      : `line:${part.allowanceId}:${part.miniBudgetLineId ?? NOT_PLANNED}`;

const toPartDrafts = (parts: readonly PurchaseFormPart[]): PartDraft[] =>
  parts.map((part) => ({ choice: choiceKey(part), amountCents: part.amountCents }));

export interface PurchaseFormMiniBudget {
  id: string;
  name: string;
  startDate: PlainDate | null;
  endDate: PlainDate | null;
  /** In order, labeled like "Kids · Ava → Mom". */
  lines: readonly { id: string; label: string }[];
}

export interface PurchaseFormProps {
  /** In the order to show them (most-used first). */
  allowances: readonly { id: string; name: string }[];
  /** Merchants used before, most used first, for suggestions. */
  merchants?: readonly string[];
  /** Offered only when the purchase date is in their window (or already picked). */
  miniBudgets?: readonly PurchaseFormMiniBudget[];
  savingsGoals?: readonly { id: string; name: string }[];
  savingsGoalsStatus?: 'loading' | 'ready' | 'error';
  onRetrySavingsGoals?: () => void;
  /** Present only when logging a new entry, not editing an existing purchase. */
  onTransferSubmit?: (values: SavingsTransferFormValues) => void;
  /** Start as a purchase (default) or a transfer to savings. */
  initialEntryKind?: 'purchase' | 'savings';
  isSaving?: boolean;
  /** A purchase to edit, or a partial draft (e.g. from a bank file) with no allowance picked. */
  initialValues?: Partial<PurchaseFormValues>;
  today: PlainDate;
  /** A problem from saving, e.g. a date outside every pay period. */
  errorMessage?: string | null;
  onSubmit: (values: PurchaseFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

/**
 * Log or edit a purchase: amount, allowance, where (optional), a note (optional), and the date.
 * A purchase can be split into parts for different allowances; the last part gets what's left.
 */
export function PurchaseForm({
  allowances,
  merchants = [],
  miniBudgets = [],
  savingsGoals = [],
  savingsGoalsStatus = 'ready',
  onRetrySavingsGoals,
  onTransferSubmit,
  initialEntryKind = 'purchase',
  isSaving = false,
  initialValues,
  today,
  errorMessage,
  onSubmit,
  onCancel,
  onDelete,
}: PurchaseFormProps) {
  const [entryKind, setEntryKind] = useState<'purchase' | 'savings'>(initialEntryKind);
  const isTransfer = onTransferSubmit !== undefined && entryKind === 'savings';
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  // null = nothing picked yet; UNASSIGNED = picked "Unassigned".
  const [allowanceId, setAllowanceId] = useState<string | null>(
    initialValues?.allowanceId === undefined ? null : (initialValues.allowanceId ?? UNASSIGNED),
  );
  // null = no line picked yet; NOT_PLANNED = picked "Not planned yet".
  const [lineId, setLineId] = useState<string | null>(
    initialValues && initialValues.miniBudgetLineId !== undefined
      ? (initialValues.miniBudgetLineId ?? NOT_PLANNED)
      : null,
  );
  const [merchant, setMerchant] = useState(initialValues?.merchant ?? '');
  const [note, setNote] = useState(initialValues?.note ?? '');
  const [date, setDate] = useState(initialValues?.date ?? today);
  const [showErrors, setShowErrors] = useState(false);
  const partIdPrefix = useId();
  // null = not split.
  const [parts, setParts] = useState<PartDraft[] | null>(
    initialValues?.splitParts ? toPartDrafts(initialValues.splitParts) : null,
  );

  const amountError = amountCents === null ? 'Enter an amount' : undefined;
  const allowanceError = allowanceId === null ? 'Pick an allowance' : undefined;
  const dateError = date ? undefined : 'Pick a date';
  const shownMiniBudgets = miniBudgets.filter(
    (budget) => budget.id === allowanceId || (date && isMiniBudgetOpen(budget, date)),
  );
  const miniBudget = miniBudgets.find((budget) => budget.id === allowanceId);
  const lineError = miniBudget && lineId === null ? 'Pick what it’s for' : undefined;

  const partChoices = new Map<
    string,
    {
      label: string;
      part: Omit<PurchaseFormPart, 'amountCents'>;
      budget?: Pick<PurchaseFormMiniBudget, 'id' | 'name'>;
    }
  >();
  for (const allowance of allowances) {
    partChoices.set(`allowance:${allowance.id}`, {
      label: allowance.name,
      part: { allowanceId: allowance.id },
    });
  }
  const partOptions: (SelectOption<string> | SelectOptionGroup<string>)[] = [];
  if (allowances.length > 0) {
    partOptions.push({
      id: 'allowances',
      label: 'Allowances',
      options: [...partChoices].map(([value, { label }]) => ({ value, label })),
    });
  }
  const pickedChoices = new Set(parts?.map((part) => part.choice));
  for (const budget of miniBudgets) {
    const lines = [...budget.lines, { id: null, label: 'Not planned yet' }].map((line) => ({
      label: line.label,
      part: { allowanceId: budget.id, miniBudgetLineId: line.id },
      budget,
    }));
    const isShown =
      (date && isMiniBudgetOpen(budget, date)) ||
      lines.some((line) => pickedChoices.has(choiceKey(line.part)));
    if (isShown) {
      for (const line of lines) partChoices.set(choiceKey(line.part), line);
      partOptions.push({
        id: `budget:${budget.id}`,
        label: budget.name,
        options: lines.map((line) => ({ value: choiceKey(line.part), label: line.label })),
      });
    }
  }
  partChoices.set(UNASSIGNED, { label: 'Unassigned', part: { allowanceId: null } });
  partOptions.push({ value: UNASSIGNED, label: 'Unassigned' });

  const earlierPartsCents = (parts ?? [])
    .slice(0, -1)
    .reduce((sum, part) => sum + (part.amountCents ?? 0), 0);
  const leftoverCents = (amountCents ?? 0) - earlierPartsCents;
  const splitError =
    parts && amountCents !== null && leftoverCents <= 0
      ? leftoverCents < 0
        ? `The parts add up to more than ${formatMoney(amountCents)}.`
        : `The last part gets nothing. Remove it or lower the others.`
      : undefined;
  const hasPartProblem = parts?.some(
    (part, index) =>
      !partChoices.has(part.choice ?? '') ||
      (index < parts.length - 1 && part.amountCents === null),
  );

  const updatePart = (index: number, change: Partial<PartDraft>) =>
    setParts(
      (current) =>
        current &&
        current.map((part, partIndex) => (partIndex === index ? { ...part, ...change } : part)),
    );

  const startSplit = () => {
    const firstChoice =
      allowanceId === null
        ? null
        : allowanceId === UNASSIGNED
          ? UNASSIGNED
          : miniBudget
            ? lineId &&
              choiceKey({ allowanceId, miniBudgetLineId: lineId === NOT_PLANNED ? null : lineId })
            : choiceKey({ allowanceId });
    setParts([
      { choice: firstChoice, amountCents: null },
      { choice: null, amountCents: null },
    ]);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    if (parts) {
      if (amountCents === null || dateError || splitError || hasPartProblem) {
        setShowErrors(true);
        return;
      }
      onSubmit({
        amountCents,
        allowanceId: null,
        date,
        merchant: merchant.trim(),
        note: note.trim(),
        splitParts: parts.map((part, index) => ({
          amountCents: index < parts.length - 1 ? (part.amountCents ?? 0) : leftoverCents,
          ...(partChoices.get(part.choice ?? '')?.part ?? { allowanceId: null }),
        })),
      });
      return;
    }
    if (amountCents === null || allowanceId === null || dateError || lineError) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      amountCents,
      allowanceId: allowanceId === UNASSIGNED ? null : allowanceId,
      ...(miniBudget && { miniBudgetLineId: lineId === NOT_PLANNED ? null : lineId }),
      date,
      merchant: merchant.trim(),
      note: note.trim(),
    });
  };

  const entryChoice = onTransferSubmit && (
    <ChoiceGroup
      label="Entry type"
      options={[
        { value: 'purchase', label: 'Purchase' },
        { value: 'savings', label: 'Transfer to savings' },
      ]}
      value={entryKind}
      onChange={(next) => {
        setEntryKind(next);
        setShowErrors(false);
      }}
      isDisabled={isSaving}
    />
  );
  if (isTransfer)
    return (
      <div className="purchase-form">
        {entryChoice}
        <SavingsForm
          goals={savingsGoals}
          status={savingsGoalsStatus}
          onRetry={onRetrySavingsGoals}
          today={today}
          initialValues={{ amountCents: amountCents ?? undefined, date, note }}
          isSaving={isSaving}
          errorMessage={errorMessage}
          onSubmit={onTransferSubmit}
          onCancel={onCancel}
        />
      </div>
    );
  return (
    <form className="purchase-form" onSubmit={handleSubmit} noValidate>
      {entryChoice}
      <MoneyField
        label="Amount"
        valueCents={amountCents}
        onChange={setAmountCents}
        isDisabled={isSaving}
        errorMessage={showErrors ? amountError : undefined}
      />
      {parts ? (
        <div className="purchase-form__split">
          {parts.map((part, index) => {
            const partNumber = index + 1;
            const isLast = index === parts.length - 1;
            const headingId = `${partIdPrefix}-${index}`;
            const budget = partChoices.get(part.choice ?? '')?.budget;
            const previousBudget = partChoices.get(parts[index - 1]?.choice ?? '')?.budget;
            const PartHeading = budget ? 'h4' : 'h3';
            return (
              <Fragment key={index}>
                {budget && (
                  <h3
                    id={`${headingId}-budget`}
                    className="purchase-form__budget-title"
                    hidden={budget.id === previousBudget?.id}
                  >
                    {budget.name}
                  </h3>
                )}
                <section
                  key="part"
                  className="purchase-form__part"
                  aria-labelledby={headingId}
                  aria-describedby={budget ? `${headingId}-budget` : undefined}
                >
                  <div className="purchase-form__part-header">
                    <PartHeading id={headingId} className="purchase-form__part-title">
                      Part {partNumber}
                    </PartHeading>
                    {parts.length > 2 && (
                      <Button
                        variant="quiet"
                        aria-label={`Remove part ${partNumber}`}
                        onPress={() =>
                          setParts(parts.filter((_, partIndex) => partIndex !== index))
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="purchase-form__part-fields">
                    <Select
                      label="Line item"
                      options={partOptions}
                      value={part.choice}
                      onChange={(choice) => updatePart(index, { choice })}
                      placeholder="What’s it for?"
                      errorMessage={
                        showErrors && !partChoices.has(part.choice ?? '')
                          ? 'Pick what it’s for'
                          : undefined
                      }
                    />
                    {isLast ? (
                      <div className="purchase-form__leftover">
                        <span className="purchase-form__leftover-label">Amount</span>
                        <span className="purchase-form__leftover-value">
                          {formatMoney(Math.max(leftoverCents, 0))}
                        </span>
                        <span className="purchase-form__leftover-hint">What’s left</span>
                      </div>
                    ) : (
                      <MoneyField
                        label="Amount"
                        valueCents={part.amountCents}
                        onChange={(next) => updatePart(index, { amountCents: next })}
                        errorMessage={
                          showErrors && part.amountCents === null ? 'Enter an amount' : undefined
                        }
                      />
                    )}
                  </div>
                </section>
              </Fragment>
            );
          })}
          {splitError && (
            <p className="purchase-form__error" role="alert">
              {splitError}
            </p>
          )}
          <div className="purchase-form__split-actions">
            <Button onPress={() => setParts([...parts, { choice: null, amountCents: null }])}>
              Add a part
            </Button>
            <Button variant="quiet" onPress={() => setParts(null)}>
              Don’t split
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="purchase-form__allowance">
            <FilterChips
              label="Allowance"
              isLabelVisible
              options={[
                ...allowances.map((allowance) => ({ id: allowance.id, label: allowance.name })),
                ...shownMiniBudgets.map((budget) => ({ id: budget.id, label: budget.name })),
                { id: UNASSIGNED, label: 'Unassigned' },
              ]}
              value={allowanceId}
              onChange={(next) => {
                setAllowanceId(next);
                setLineId(null);
              }}
            />
            {showErrors && allowanceError && (
              <p className="purchase-form__error">{allowanceError}</p>
            )}
          </div>
          {miniBudget && (
            <Select
              label="What’s it for?"
              options={[
                ...miniBudget.lines.map((line) => ({ value: line.id, label: line.label })),
                { value: NOT_PLANNED, label: 'Not planned yet' },
              ]}
              value={lineId}
              onChange={setLineId}
              placeholder="Pick a line"
              description={`A line in ${miniBudget.name}.`}
              errorMessage={showErrors ? lineError : undefined}
            />
          )}
          <Button variant="quiet" onPress={startSplit}>
            Split this purchase
          </Button>
        </>
      )}
      {!isTransfer && (
        <ComboField
          label="Where (optional)"
          value={merchant}
          onChange={setMerchant}
          options={merchants}
          suggestions={matchMerchants(merchants, merchant)}
          placeholder="Costco"
        />
      )}
      <TextField
        label="Note (optional)"
        value={note}
        onChange={setNote}
        isDisabled={isSaving}
        placeholder={isTransfer ? 'Extra savings' : 'Birthday gift'}
      />
      <DateField
        label="Date"
        value={date}
        onChange={setDate}
        isDisabled={isSaving}
        errorMessage={showErrors ? dateError : undefined}
      />
      {errorMessage && (
        <p className="purchase-form__error" role="alert">
          {errorMessage}
        </p>
      )}
      <div className="purchase-form__actions">
        <Button type="submit" variant="primary" isFullWidth isDisabled={isSaving}>
          {isSaving ? 'Saving…' : isTransfer ? 'Save transfer' : 'Save purchase'}
        </Button>
        {onCancel && (
          <Button variant="quiet" isFullWidth isDisabled={isSaving} onPress={onCancel}>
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
