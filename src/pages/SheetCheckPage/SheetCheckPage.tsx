import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ListRow } from '../../components/ListRow';
import { PeriodSwitcher } from '../../components/PeriodSwitcher';
import { TextField } from '../../components/TextField';
import { useOccurrencesForPeriod } from '../../data/stores/entityStores';
import { useAutoPayItemIds } from '../../data/stores/useAutoPayItemIds';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { compareSheetToApp } from '../../functions/compareSheetToApp';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { parseSheetCheckRows } from '../../functions/parseSheetCheckRows';
import { todayPlainDate } from '../../functions/plainDate';
import './SheetCheckPage.css';

function ResultGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="sheet-check-page__group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul className="sheet-check-page__list">{children}</ul>
    </section>
  );
}

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

/** Paste bill rows from our hand-kept sheet to see where they differ from the app. Read-only. */
export function SheetCheckPage() {
  const today = todayPlainDate();
  const { periods, periodId, currentId, setChosenId } = usePeriodChoice(today);
  const occurrences = useOccurrencesForPeriod(periodId);
  const autoPayItemIds = useAutoPayItemIds();
  const [text, setText] = useState('');
  const { rows, problems } = useMemo(() => parseSheetCheckRows(text, today), [text, today]);
  const result = useMemo(
    () => compareSheetToApp({ sheetRows: rows, occurrences, autoPayItemIds }),
    [rows, occurrences, autoPayItemIds],
  );
  const hasPasted = text.trim() !== '';

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Check against our sheet</h1>
      <p>
        In your sheet, select the bill rows (Due Date through Paid), copy them, and paste them here.
        Nothing is changed — this only shows what’s different.
      </p>
      {periods.length > 0 && (
        <PeriodSwitcher
          periods={periods}
          value={periodId}
          currentId={currentId}
          onChange={setChosenId}
        />
      )}
      <div className="sheet-check-page__input">
        <TextField
          label="Rows from your sheet"
          description="Columns: Due Date, Auto Pay, Amount, Company, Category, Paid."
          isMultiline
          value={text}
          onChange={setText}
        />
      </div>
      {hasPasted && (
        <div className="sheet-check-page__results">
          {problems.length > 0 && (
            <div className="sheet-check-page__note" role="status">
              <p>We couldn’t read these rows, so they’re left out:</p>
              <ul>
                {problems.map((problem, index) => (
                  <li key={index}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {result.different.length > 0 && (
            <ResultGroup
              id="different-heading"
              title={count(result.different.length, 'different', 'different')}
            >
              {result.different.map(({ app, differences }) => (
                <ListRow
                  key={app.id}
                  title={app.name}
                  subtitle={
                    <span className="sheet-check-page__differences">
                      {differences.map((difference) => (
                        <span key={difference.field}>
                          {`${difference.field}: sheet ${difference.sheet} · app ${difference.app}`}
                        </span>
                      ))}
                    </span>
                  }
                />
              ))}
            </ResultGroup>
          )}
          {result.onlyInSheet.length > 0 && (
            <ResultGroup
              id="sheet-only-heading"
              title={count(result.onlyInSheet.length, 'only in the sheet', 'only in the sheet')}
            >
              {result.onlyInSheet.map((row, index) => (
                <ListRow
                  key={`${row.company}-${index}`}
                  title={row.company}
                  subtitle={`Due ${formatShortDate(row.dueDate)}`}
                  end={formatMoney(row.amountCents)}
                />
              ))}
            </ResultGroup>
          )}
          {result.onlyInApp.length > 0 && (
            <ResultGroup
              id="app-only-heading"
              title={count(result.onlyInApp.length, 'only in the app', 'only in the app')}
            >
              {result.onlyInApp.map((occurrence) => (
                <ListRow
                  key={occurrence.id}
                  title={occurrence.name}
                  subtitle={`Due ${formatShortDate(occurrence.dueDate)}`}
                  end={formatMoney(occurrence.actualAmountCents ?? occurrence.plannedAmountCents)}
                />
              ))}
            </ResultGroup>
          )}
          {result.matches.length > 0 && (
            <ResultGroup
              id="matches-heading"
              title={count(result.matches.length, 'match', 'matches')}
            >
              {result.matches.map(({ app }) => (
                <ListRow
                  key={app.id}
                  title={app.name}
                  end={formatMoney(app.actualAmountCents ?? app.plannedAmountCents)}
                />
              ))}
            </ResultGroup>
          )}
        </div>
      )}
    </>
  );
}

export default SheetCheckPage;
