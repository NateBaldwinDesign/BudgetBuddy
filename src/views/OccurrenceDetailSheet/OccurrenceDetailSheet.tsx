import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-aria-components';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { BillOccurrence } from '../../data/schemas';
import type { OccurrenceDetails } from '../../data/stores/occurrenceActions';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import { formatMoney } from '../../functions/formatMoney';
import { formatDateRange, formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import { toWebLink } from '../../functions/toWebLink';
import './OccurrenceDetailSheet.css';

interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface OccurrenceDetailSheetProps {
  /** The bill to show; null keeps the sheet closed. */
  occurrence: BillOccurrence | null;
  periods: readonly PeriodRange[];
  today: PlainDate;
  /** The bill's or debt's saved payment website. Shows a "Pay online" link when it's a web address. */
  paymentUrl?: string;
  /** Opens with "Paid" already on, e.g. after tapping the check on an estimated bill. */
  isMarkingPaid?: boolean;
  /** Starts with this amount and date paid, e.g. from a bank file. */
  initialPayment?: { amountCents: number; paidDate: PlainDate };
  /** Saves the details. Resolves to a problem message, or null when saved. */
  onSave: (id: string, details: OccurrenceDetails) => Promise<string | null>;
  onClose: () => void;
}

/** Bottom sheet for one bill: mark it paid, record the amount and date, move it, or add notes. */
export function OccurrenceDetailSheet({
  occurrence,
  onClose,
  ...props
}: OccurrenceDetailSheetProps) {
  return (
    <BottomSheet
      title={occurrence ? occurrence.name : 'Bill'}
      isOpen={occurrence !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {occurrence && (
        <OccurrenceDetailForm
          key={occurrence.id}
          occurrence={occurrence}
          onClose={onClose}
          {...props}
        />
      )}
    </BottomSheet>
  );
}

function OccurrenceDetailForm({
  occurrence,
  periods,
  today,
  paymentUrl = '',
  isMarkingPaid = false,
  initialPayment,
  onSave,
  onClose,
}: OccurrenceDetailSheetProps & { occurrence: BillOccurrence }) {
  const [isPaid, setIsPaid] = useState(occurrence.isPaid || isMarkingPaid);
  const [amountCents, setAmountCents] = useState<number | null>(
    initialPayment?.amountCents ?? occurrence.actualAmountCents ?? occurrence.plannedAmountCents,
  );
  const [paidDate, setPaidDate] = useState(
    initialPayment?.paidDate ?? occurrence.paidDate ?? today,
  );
  const [dueDate, setDueDate] = useState(occurrence.dueDate);
  const [notes, setNotes] = useState(occurrence.notes);
  const [plannedPayoff, setPlannedPayoff] = useState(occurrence.plannedPayoff);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const paymentLink = toWebLink(paymentUrl);
  const period = dueDate ? findPeriodForDate(dueDate, periods) : undefined;
  const isMoving = dueDate !== occurrence.dueDate;
  const dueDescription = period
    ? `In the ${formatDateRange(period.startDate, period.endDate)} paycheck.${isMoving ? ' Only this bill moves.' : ''}`
    : undefined;
  const dueError = dueDate && !period ? 'Pick a date inside one of your pay periods.' : undefined;

  const handleSave = async () => {
    if (amountCents === null || !dueDate || (isPaid && !paidDate)) {
      setError('Fill in the amount and dates.');
      return;
    }
    if (dueError) return;
    const isUnchangedPlan =
      amountCents === occurrence.plannedAmountCents && occurrence.actualAmountCents === null;
    setIsSaving(true);
    const problem = await onSave(occurrence.id, {
      isPaid,
      actualAmountCents: isUnchangedPlan ? null : amountCents,
      paidDate: isPaid ? paidDate : null,
      dueDate,
      notes,
      plannedPayoff,
    });
    setIsSaving(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <div className="occurrence-detail-sheet">
      <p className="occurrence-detail-sheet__hint">
        Planned {formatMoney(occurrence.plannedAmountCents)}
        {occurrence.dueDate !== occurrence.originalDueDate &&
          ` · Originally due ${formatShortDate(occurrence.originalDueDate)}`}
      </p>
      {paymentLink && (
        <Link
          className="occurrence-detail-sheet__pay-link"
          href={paymentLink}
          target="_blank"
          rel="noopener noreferrer"
        >
          Pay online
          <ExternalLink aria-hidden="true" size={18} />
          <span className="visually-hidden"> (opens in a new tab)</span>
        </Link>
      )}
      <Switch label="Paid" isSelected={isPaid} onChange={setIsPaid} />
      <MoneyField
        label={isPaid ? 'Amount paid' : 'Amount'}
        valueCents={amountCents}
        onChange={setAmountCents}
      />
      {isPaid && <DateField label="Date paid" value={paidDate} onChange={setPaidDate} />}
      <DateField
        label="Due date"
        value={dueDate}
        onChange={setDueDate}
        description={dueDescription}
        errorMessage={dueError}
      />
      <div>
        <Switch
          label="Planning to pay this off"
          isSelected={plannedPayoff}
          onChange={setPlannedPayoff}
        />
        <p className="occurrence-detail-sheet__hint">
          Still counts as a bill. The summary also shows what’s left if it’s paid off.
        </p>
      </div>
      <TextField label="Notes (optional)" value={notes} onChange={setNotes} isMultiline />
      {error && (
        <p className="occurrence-detail-sheet__error" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" isFullWidth isPending={isSaving} onPress={() => void handleSave()}>
        Save
      </Button>
      <Button variant="quiet" isFullWidth onPress={onClose}>
        Cancel
      </Button>
    </div>
  );
}
