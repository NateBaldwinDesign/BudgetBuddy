import { isValid, parse } from 'date-fns';
import { toPlainDate, type PlainDate } from './plainDate';

const FORMATS = [
  'yyyy-MM-dd',
  'M/d/yyyy',
  'M/d/yy',
  'MMM d, yyyy',
  'MMMM d, yyyy',
  'MMM d yyyy',
  'MMMM d yyyy',
];

function readDate(text: string): PlainDate | null {
  const cleaned = text.trim().replace(/^"|"$/g, '');
  for (const pattern of FORMATS) {
    const date = parse(cleaned, pattern, new Date(2000, 0, 1));
    if (isValid(date) && date.getFullYear() >= 2000) return toPlainDate(date);
  }
  return null;
}

export interface PayCalendarProblem {
  lineNumber: number;
  text: string;
}

/**
 * Reads pasted or uploaded pay dates, one per line (spreadsheet rows work too: the first cell that
 * looks like a date is used). Lines that can't be read are listed as problems instead of guessed.
 */
export function parsePayCalendar(text: string): {
  dates: PlainDate[];
  problems: PayCalendarProblem[];
} {
  const dates = new Set<PlainDate>();
  const problems: PayCalendarProblem[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const date = readDate(line) ?? line.split(/[\t,]/).map(readDate).find(Boolean) ?? null;
    if (date) dates.add(date);
    else problems.push({ lineNumber: index + 1, text: line.trim() });
  });
  return { dates: [...dates].sort(), problems };
}
