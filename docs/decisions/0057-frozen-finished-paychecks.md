# 0057. A finished paycheck keeps the number it ended with

- Status: accepted
- Date: 2026-12-18

## Decision

- Every paycheck — running or finished — uses one "Left in paycheck" formula: money in, plus what
  it carried in, minus bills, allowances (at their full amount), overages, spending outside
  allowances, savings, and set-asides. The paycheck screen, the "paycheck is done" prompt, and
  "From last paycheck" all use it (`totalSpendingForPeriod`), so they always agree.
- Allowances store the date they were archived (`archivedOn`, sheet column **Archived On**, schema
  version 18). An archived allowance still counts on paychecks that ended **before** that date and
  never on the paycheck it was archived in or later (unless purchases are logged to it there).
  Allowances archived before this change use the day they were last edited as the archive date.
- Planned savings that were never marked saved still drop to $0 after a paycheck ends (0042).

## Why

Nate archived a $500 allowance on Dec 14, during the Dec 4–17 paycheck. While it ran, the paycheck
showed $75.63 left. The day after it ended, the screen brought the archived allowance back
(−$424.37), and the prompt used a different "real spending" formula. Past paychecks must not move.

## Options rejected

- **Finished paychecks count real spending instead of allowances** (the old 0038 rule): the
  number changes the day a paycheck ends and differs from what we saw while budgeting.
