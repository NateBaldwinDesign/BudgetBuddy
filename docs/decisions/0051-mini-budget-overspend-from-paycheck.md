# 0051. Mini budget overspending comes out of the paycheck

- Status: accepted
- Date: 2026-12-15
- Amends: 0043 ("Going over shows only on the mini budget, never in a paycheck's math")

**Amended by [0055](0055-mini-budget-reserves-and-linked-savings.md):** only eligible
current/past reserves cover a purchase; future money never reimburses an earlier paycheck.
Mini budget purchases now have their own summary line, separate from ordinary overages.
Same-paycheck spending and unused reserve split the original reservation, not its cost.

## Decision

A mini budget's purchases are still covered first by the money added to it (paycheck set-aside, savings, and "Other money"). Once that money runs out, the rest of each purchase comes out of **the paycheck the purchase is in**. It is counted in that paycheck's **Overages** line, lowers "Left in paycheck", and carries into the next paycheck like any other overage (decision 0034). Purchases use up the money in date order (then by ID), so the same purchase always gets the same answer.

The "This Pay Period" Google Sheet tab now builds its bottom line from the same totals as the Paycheck screen (`getPeriodTotals`), with the same labels: Money in, From last paycheck, Bills, Allowances, Savings, Set aside, Overages, Non-budget spending, Balance correction, Left in paycheck. Empty lines are left out. It used to show only Money in − Bills − Spent, which skipped savings, non-budget spending, and set-aside money.

No schema, sheet column, or dependency changes.

## Why

A mini budget with no real money added (for example, a planned amount entered as "Other money") let real spending disappear from every paycheck, so the app showed about $300 more left over than the bank. Charging only the uncovered part keeps funded mini budgets working exactly as before.

## Options rejected

- **Charge every mini budget purchase to its paycheck:** would count money twice when it was already set aside or pulled from savings.
- **Warn only, no math change:** the paycheck total would still not match the bank.

## Risks

Editing an earlier purchase's date can move which paycheck absorbs the overage, since money is used up in date order.
