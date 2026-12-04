# 0021. Planned items become allowances; flexible allowances get trimmed first

- Status: accepted
- Date: 2026-12-04

## Decision

- A planned item (a bill of type `plannedExpense`, like a date night or a birthday) has a
  **Make it an allowance** menu action, including in past paychecks. It adds the item's amount
  to that paycheck's allowance for its category and removes it from the bills list. If it was
  already paid, the payment is logged as a purchase. The planned item itself is removed once it
  has no paychecks left.
- Allowance categories have a `flexible` flag (schema v3, `Flexible` column on the Categories
  tab). Flexible = fun money we can trim; everything else is a must-have.
- When bills plus allowances add up to more than a paycheck, the Spending tab suggests trimming
  flexible allowances **by the same share** for that paycheck only. Nothing changes until we
  tap **Trim flexible allowances**. Ended paychecks show no suggestion.

## Why

Fun money shouldn't look like a bill, and it should be the first thing to give when money is
short — but only with our say-so (we never apply suggestions automatically).

## Options rejected

- Shrinking flexible allowances automatically: changes our plan without asking.
- Trimming the biggest allowance first: less fair than an even share.
