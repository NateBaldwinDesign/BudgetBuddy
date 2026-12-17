---
name: money-and-dates
description: How Budget Buddy handles money (integer cents), calendar dates (plain YYYY-MM-DD), schedules, and pay periods. Use for any calculation with amounts, dates, schedules, or periods.
---

# Money and dates

## When to use

Any code that adds, compares, formats, or parses money or dates, generates schedules, or assigns things to pay periods.

## Money

- Store and calculate in **integer cents** (`plannedAmountCents: 34100`). Never floats for money.
- Parse user input with `parseMoneyInput("$1,000.50") → 100050 | null`.
- Display with `formatMoney(cents)` (`"$1,000.50"`). Sheets store dollars; the sheet mapper converts.
- Round only at the edges (interest estimates use `Math.round`).

## Dates

- `PlainDate` = `"YYYY-MM-DD"` string. No `Date` objects in stored data, no times, no time zones.
- Use helpers in `src/functions/plainDate.ts` (`addDays`, `comparePlainDates`, `toPlainDate`, `fromPlainDate`), which wrap date-fns.
- Functions that depend on "today" take `today: PlainDate` as a parameter (easy to test).

## Schedules and pay periods

- Ordinary monthly funding moves use `resolveAllowanceFunding` and stable
  allowance/month window IDs. Never shift existing `monthPaycheck` globally.
  Recorded coverage stays protected; only unused funding moves. Active monthly
  reserves survive paycheck closure and release unused cash forward at renewal.

- `listScheduleDates(schedule, from, to)` is the only way to expand a schedule.
- A pay period runs from a paycheck date through the day before the next paycheck. `findPeriodForDate(date, periods)`.
- Occurrence IDs are predictable: `${itemId}_${originalDueDate}`.
- Single-occurrence changes live on the occurrence row (`dueDate` differs from `originalDueDate`, `amountOverrideCents`), never on the schedule.

## Example

Mini budgets use `accountMiniBudgets`, not lifetime funding minus lifetime spending.
Paycheck reserves start in their own period. Dated external additions retain purchase-ID
cutoffs so later money cannot reimburse older purchases, including existing same-day ones.
Unfunded spending is never negative reserve debt. Actual linked savings and future forecasts
use an explicit as-of date; dated transfer lots fulfill one existing plan source.

```ts
const dates = listScheduleDates({ kind: 'monthlyOnDay', day: 31 }, '2027-02-01', '2027-03-31');
// → ['2027-02-28', '2027-03-31']
```
