import { AlertTriangle } from 'lucide-react';
import type { SheetProblem } from '../../data/sync/syncEngine';
import './SheetNeedsAttention.css';

export interface SheetNeedsAttentionProps {
  problems: SheetProblem[];
  sheetUrl?: string;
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
        {problems.map((problem) => (
          <li key={`${problem.tab}-${problem.rowNumber}`} className="sheet-needs-attention__item">
            <span className="sheet-needs-attention__where">
              {problem.tab}, row {problem.rowNumber}
            </span>
            <span>{problem.message}</span>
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
