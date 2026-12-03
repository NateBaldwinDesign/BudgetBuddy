import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { applyPayCalendarDates } from '../../data/stores/payPeriodActions';
import { formatShortDate } from '../../functions/formatShortDate';
import { parsePayCalendar } from '../../functions/parsePayCalendar';
import { todayPlainDate } from '../../functions/plainDate';
import './PayCalendarPage.css';

const withYear = (date: string) => `${formatShortDate(date)}, ${date.slice(0, 4)}`;

/** Paste or upload a full pay calendar to replace the generated paydays. */
export function PayCalendarPage() {
  const [text, setText] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [, navigate] = useLocation();
  const today = todayPlainDate();
  const { dates, problems } = useMemo(() => parsePayCalendar(text), [text]);
  const skippedDates = dates.filter((date) => date <= today);
  const upcoming = dates.filter((date) => date > today);

  const handleFile = async (file: File | undefined) => {
    if (file) setText(await file.text());
  };

  const handleApply = async () => {
    setIsApplying(true);
    await applyPayCalendarDates(upcoming, today);
    setIsApplying(false);
    navigate('/paycheck');
  };

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Pay calendar</h1>
      <p>
        If you have your employer’s list of paydays, paste it here. It replaces the paydays Budget
        Buddy guessed from now on. Past pay periods aren’t changed.
      </p>
      <div className="pay-calendar-page__input">
        <TextField
          label="Paydays"
          description="One date per line, like 12/18/2026 or Dec 18, 2026. Spreadsheet rows work too."
          isMultiline
          value={text}
          onChange={setText}
        />
        <label className="pay-calendar-page__file">
          <span>Or choose a file (.csv or .txt)</span>
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </label>
      </div>
      {text.trim() && (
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
              Skipping {skippedDates.length} {skippedDates.length === 1 ? 'date' : 'dates'} that
              already passed.
            </p>
          )}
          {problems.length > 0 && (
            <div className="pay-calendar-page__note" role="status">
              <p>We couldn’t read these lines, so they’ll be left out:</p>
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
            variant="primary"
            isDisabled={upcoming.length === 0}
            isPending={isApplying}
            onPress={() => void handleApply()}
          >
            Use these paydays
          </Button>
        </section>
      )}
    </>
  );
}

export default PayCalendarPage;
