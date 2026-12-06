import { describe, expect, it } from 'vitest';
import script from '../../apps-script/billReminders.gs?raw';

interface ReminderBill {
  name: string;
  dueDate: string;
  amountCents: number;
}
const { findBillsToRemind, buildReminderEmail } = new Function(
  `${script}\nreturn { findBillsToRemind, buildReminderEmail };`,
)() as {
  findBillsToRemind: (
    occurrences: Record<string, unknown>[],
    autoPayItemIds: Set<string>,
    today: string,
    daysAhead: number,
  ) => ReminderBill[];
  buildReminderEmail: (bills: ReminderBill[]) => { subject: string; body: string };
};

const row = (extra: Record<string, unknown>) => ({
  'Item ID': 'comcast',
  Name: 'Comcast',
  'Due Date': '2026-12-10',
  'Planned Amount': 75,
  'Actual Amount': '',
  'Paid?': false,
  'Payoff Planned?': false,
  Deleted: false,
  ...extra,
});

describe('bill reminder script', () => {
  it.each([
    ['due today', {}, true],
    ['due in 3 days', { 'Due Date': '2026-12-13' }, true],
    ['due in 4 days', { 'Due Date': '2026-12-14' }, false],
    ['already past due', { 'Due Date': '2026-12-09' }, false],
    ['paid', { 'Paid?': true }, false],
    ['paid (text)', { 'Paid?': 'TRUE' }, false],
    ['removed', { Deleted: 'TRUE' }, false],
    ['planned payoff (only a label)', { 'Payoff Planned?': true }, true],
    ['auto-pay', { 'Item ID': 'netflix' }, false],
    ['US date text', { 'Due Date': '12/12/2026' }, true],
  ])('%s → reminded: %s', (_label, extra, expected) => {
    const bills = findBillsToRemind([row(extra)], new Set(['netflix']), '2026-12-10', 3);
    expect(bills.length === 1).toBe(expected);
  });

  it('uses the actual amount when there is one and sorts by due date', () => {
    const bills = findBillsToRemind(
      [row({ Name: 'Water', 'Due Date': '2026-12-12', 'Actual Amount': '$1,234.50' }), row({})],
      new Set(),
      '2026-12-10',
      3,
    );
    expect(bills).toEqual([
      { name: 'Comcast', dueDate: '2026-12-10', amountCents: 7500 },
      { name: 'Water', dueDate: '2026-12-12', amountCents: 123450 },
    ]);
  });

  it('writes a plain-English email', () => {
    const email = buildReminderEmail([
      { name: 'Comcast', dueDate: '2026-12-10', amountCents: 7500 },
      { name: 'Water', dueDate: '2026-12-12', amountCents: 123450 },
    ]);
    expect(email.subject).toBe('Budget Buddy: 2 bills to pay by hand soon');
    expect(email.body).toContain('• Comcast — $75.00 — due Thu, Dec 10');
    expect(email.body).toContain('• Water — $1,234.50 — due Sat, Dec 12');
  });
});
