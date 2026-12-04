import { AlertTriangle } from 'lucide-react';
import type { SheetProblem } from '../../data/sync/syncEngine';
import './SheetNeedsAttention.css';

export interface SheetNeedsAttentionProps {
  problems: SheetProblem[];
  sheetUrl?: string;
}

interface ProblemGroup {
  tab: string;
  message: string;
  rowNumbers: number[];
}

/** The same problem on many rows of one tab becomes one line, so a long sheet stays readable. */
function groupProblems(problems: SheetProblem[]): ProblemGroup[] {
  const groups = new Map<string, ProblemGroup>();
  for (const { tab, message, rowNumber } of problems) {
    const key = `${tab}\n${message}`;
    const group = groups.get(key) ?? { tab, message, rowNumbers: [] };
    group.rowNumbers.push(rowNumber);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** "row 4", or "rows 5–9, 12 (6 rows)" with runs of rows shortened. */
function describeRows(rowNumbers: number[]): string {
  const sorted = [...rowNumbers].sort((a, b) => a - b);
  const [first = 0] = sorted;
  if (sorted.length === 1) return `row ${first}`;
  const runs: string[] = [];
  let start = first;
  let previous = start;
  for (const rowNumber of [...sorted.slice(1), Infinity]) {
    if (rowNumber === previous + 1) {
      previous = rowNumber;
      continue;
    }
    runs.push(start === previous ? `${start}` : `${start}–${previous}`);
    start = previous = rowNumber;
  }
  return `rows ${runs.join(', ')} (${sorted.length} rows)`;
}

/** Rows in the spreadsheet the app couldn't read (usually a hand edit). Nothing is lost; they're just skipped. */
export function SheetNeedsAttention({ problems, sheetUrl }: SheetNeedsAttentionProps) {
  if (problems.length === 0) return null;
  return (
    <section className="sheet-needs-attention" aria-labelledby="sheet-needs-attention-heading">
      <h3 id="sheet-needs-attention-heading" className="sheet-needs-attention__title">
        <AlertTriangle aria-hidden="true" size={20} />
        Sheet needs attention
      </h3>
      <p>
        These rows were changed in the spreadsheet in a way the app can’t read. Fix them in the
        sheet and they’ll come back.
      </p>
      <ul className="sheet-needs-attention__list">
        {groupProblems(problems).map((group) => (
          <li key={`${group.tab}-${group.message}`} className="sheet-needs-attention__item">
            <span className="sheet-needs-attention__where">
              {group.tab}, {describeRows(group.rowNumbers)}
            </span>
            <span>{group.message}</span>
          </li>
        ))}
      </ul>
      {sheetUrl && (
        <a className="sheet-needs-attention__link" href={sheetUrl} target="_blank" rel="noreferrer">
          Open the spreadsheet
        </a>
      )}
    </section>
  );
}
