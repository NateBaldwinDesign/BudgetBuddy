# 0047 — Which allowances show on a paycheck

Date: 2026-12-14

## Decision

- An **archived** allowance drops off paychecks that haven't ended (its card and its amount in the
  "Allowances" total). Paychecks that have ended keep it as it was. If purchases are still logged to
  it on that paycheck (or that month, for monthly allowances), it stays until they're moved or removed.
- A **monthly** allowance set to "first paycheck" or "second paycheck" shows its card only on that
  paycheck. It also shows on another paycheck that month while that paycheck has purchases for it.

- A **skipped** allowance ($0 for this paycheck or month, with nothing spent) moves from the card
  list to a "Skipped this paycheck" list on the Allowances tab. Spending on it brings its card back,
  shown as over. See 0052.

## Why

Nate archived an allowance and changed another to "second paycheck only", but both kept showing on
every paycheck, which made the Spending tab confusing.
