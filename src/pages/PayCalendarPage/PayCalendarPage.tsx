import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import {
  applyPayCalendarDates,
  previewPayCalendarDates,
  type PayCalendarPreview,
} from '../../data/stores/payCalendarActions';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { parsePayCalendar } from '../../functions/parsePayCalendar';
import { todayPlainDate } from '../../functions/plainDate';
import './PayCalendarPage.css';

const withYear = (date: string) => `${formatShortDate(date)}, ${date.slice(0, 4)}`;

interface PayCalendarPageProps {
  previewCalendar?: typeof previewPayCalendarDates;
  applyCalendar?: typeof applyPayCalendarDates;
}

/** Reviews a year's unused paydays without moving or deleting existing budget entries. */
export function PayCalendarPage({
  previewCalendar = previewPayCalendarDates,
  applyCalendar = applyPayCalendarDates,
}: PayCalendarPageProps) {
  const today = todayPlainDate();
  const [yearText, setYearText] = useState(String(Number(today.slice(0, 4)) + 1));
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'idle' | 'reading' | 'reviewing' | 'applying'>('idle');
  const [preview, setPreview] = useState<PayCalendarPreview | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButtonId = useId();
  const hadPreview = useRef(false);
  const { dates, problems } = useMemo(() => parsePayCalendar(text), [text]);
  const year = Number(yearText);
  const skippedDates = dates.filter((date) => date <= today);
  const upcoming = dates.filter((date) => date > today);
  const isBusy = phase !== 'idle';
  const isYearValid = /^\d{4}$/.test(yearText) && year >= Number(today.slice(0, 4)) && year <= 9998;
  const hasInvalidDates =
    problems.length > 0 || dates.some((date) => Number(date.slice(0, 4)) !== year);

  useEffect(() => {
    if (preview) reviewHeading.current?.focus();
    else if (hadPreview.current) document.getElementById(reviewButtonId)?.focus();
    hadPreview.current = preview !== null;
  }, [preview, reviewButtonId]);

  const clearReview = () => {
    setPreview(null);
    setError('');
    setMessage('');
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    clearReview();
    setPhase('reading');
    try {
      setText(await file.text());
    } catch {
      setError('We couldn’t read that file. Try again or paste the dates instead.');
    } finally {
      setPhase('idle');
    }
  };

  const handleReview = async () => {
    clearReview();
    if (!isYearValid) {
      setError('Choose this year or a future year, written with four digits.');
      return;
    }
    if (hasInvalidDates) {
      setError(
        `Fix the unreadable lines and make sure every payday is in ${year}. Nothing has changed.`,
      );
      return;
    }
    if (upcoming.length === 0) {
      setError('Add at least one upcoming payday to review. Nothing has changed.');
      return;
    }
    setPhase('reviewing');
    try {
      setPreview(await previewCalendar(dates, year, today));
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : 'We couldn’t review the calendar. Try again.',
      );
    } finally {
      setPhase('idle');
    }
  };

  const handleApply = async () => {
    if (!preview) return;
    setPhase('applying');
    setError('');
    try {
      await applyCalendar(preview, todayPlainDate());
      setMessage('Calendar saved on this device. Existing budgets were not changed.');
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : 'We couldn’t save the calendar. Review it again before retrying.',
      );
    } finally {
      setPreview(null);
      setPhase('idle');
    }
  };

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Pay calendar</h1>
      <p>
        Add your employer’s paydays for one year. Review the changes before saving. Current and past
        paychecks, dates outside that year, and existing budgets are protected.
      </p>
      <div className="pay-calendar-page__input">
        <TextField
          label="Calendar year"
          description="Use a complete list for this year. Paydays in other years are not replaced."
          inputMode="numeric"
          value={yearText}
          errorMessage={error && !isYearValid ? error : undefined}
          isDisabled={isBusy}
          onChange={(value) => {
            clearReview();
            setYearText(value);
          }}
        />
        <TextField
          label="Paydays"
          description="One date per line, including the year, like 1/15/2027 or Jan 15, 2027. Spreadsheet rows work too."
          isMultiline
          value={text}
          errorMessage={error && hasInvalidDates ? error : undefined}
          isDisabled={isBusy}
          onChange={(value) => {
            clearReview();
            setText(value);
          }}
        />
        <label className="pay-calendar-page__file">
          <span>Or choose a file (.csv or .txt)</span>
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            disabled={isBusy}
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </label>
      </div>
      <div role="alert">{error}</div>
      <p role="status">
        {phase === 'reading'
          ? 'Reading file…'
          : phase === 'reviewing'
            ? 'Checking the calendar…'
            : phase === 'applying'
              ? 'Saving the reviewed calendar…'
              : message}
      </p>
      {text.trim() && !preview && (
        <section className="pay-calendar-page__preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">
            {upcoming.length === 1 ? '1 upcoming payday' : `${upcoming.length} upcoming paydays`}
          </h2>
          {upcoming.length > 0 && (
            <ul className="pay-calendar-page__dates">
              {upcoming.map((date) => (
                <li key={date}>{withYear(date)}</li>
              ))}
            </ul>
          )}
          {skippedDates.length > 0 && (
            <p className="pay-calendar-page__note">
              Leaving {skippedDates.length} current or past{' '}
              {skippedDates.length === 1 ? 'date' : 'dates'} unchanged.
            </p>
          )}
          {problems.length > 0 && (
            <div className="pay-calendar-page__note" role="status">
              <p>Fix these lines before reviewing. They will not be silently left out:</p>
              <ul>
                {problems.map((problem) => (
                  <li key={problem.lineNumber}>
                    Line {problem.lineNumber}: “{problem.text}”
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button
            id={reviewButtonId}
            variant="primary"
            isDisabled={isBusy}
            isPending={phase === 'reviewing'}
            onPress={() => void handleReview()}
          >
            Review calendar
          </Button>
        </section>
      )}
      {!text.trim() && (
        <Button id={reviewButtonId} isDisabled={isBusy} onPress={() => void handleReview()}>
          Review calendar
        </Button>
      )}
      {preview && (
        <section className="pay-calendar-page__preview" aria-labelledby="review-heading">
          <h2 ref={reviewHeading} tabIndex={-1} id="review-heading">
            Review {preview.year} calendar
          </h2>
          <p>Existing bill assignments, payments, income and spending stay unchanged.</p>
          {preview.problems.length > 0 ? (
            <div role="alert">
              <p>Nothing will change. These paychecks need separate attention:</p>
              <ul>
                {preview.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {preview.save.length === 0 && preview.remove.length === 0 ? (
                <p>These paydays already match. There is nothing to change.</p>
              ) : (
                <ul>
                  {preview.save.map((period) => (
                    <li key={period.id}>
                      Save paycheck: {withYear(period.startDate)} through {withYear(period.endDate)}
                      .
                    </li>
                  ))}
                  {preview.remove.map((period) => (
                    <li key={period.id}>
                      Remove empty paycheck: {withYear(period.startDate)}. It has no budget entries.
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary>
                  New budget entries ({preview.income.length + preview.bills.length})
                </summary>
                <ul>
                  {preview.income.map((entry) => (
                    <li key={`income-${entry.id}`}>
                      Expected income: {entry.name}, {formatMoney(entry.expectedCents)},{' '}
                      {withYear(entry.date)}.
                    </li>
                  ))}
                  {preview.bills.map((bill) => (
                    <li key={`bill-${bill.id}`}>
                      Bill: {bill.name}, {formatMoney(bill.plannedAmountCents)}, due{' '}
                      {withYear(bill.dueDate)}.
                    </li>
                  ))}
                </ul>
              </details>
              {(preview.save.length > 0 || preview.remove.length > 0) && (
                <Button
                  variant="primary"
                  isDisabled={isBusy}
                  isPending={phase === 'applying'}
                  onPress={() => void handleApply()}
                >
                  Save reviewed calendar
                </Button>
              )}
            </>
          )}
          <Button isDisabled={isBusy} onPress={clearReview}>
            Cancel review
          </Button>
        </section>
      )}
    </>
  );
}

export default PayCalendarPage;
