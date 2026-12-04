# 0026 — Debt payoff page with payment comparisons

**Date:** 2026 · **Status:** Accepted

## Context

A debt card can say "Never pays off at this payment" but gave no way to see what a better payment would do.

## Decision

- Tapping a debt's name opens `/debts/<id>`: balance, rate, and payment, plus a payoff planner.
- `projectPayoff` (in `src/functions/`) runs the payment schedule month by month (the same interest math as `estimatePayoff`, which now wraps it) and returns the balance after each payment. `paymentToPayOffWithin` finds the smallest whole-dollar payment that finishes within N months.
- The planner compares **Your payment**, a **Trying $X** amount typed in, and payments that finish in **12** and **6 months**: payoff date, number of payments, interest, and total cost (with a bar split into balance and interest).
- The tried payment is a preview only. It is never saved.
- The balance-over-time chart is a small hand-made SVG (`BalanceChart`). No chart library was added. Each line has its own dash pattern, so lines aren't told apart by color alone, and a text summary is read to screen readers.

## Rejected

- A chart library (e.g. Recharts): one simple line chart doesn't justify a new dependency.
