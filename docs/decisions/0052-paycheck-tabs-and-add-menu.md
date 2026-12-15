# 0052. Paycheck tabs, filters, skipping an allowance, and one Add menu

- Status: accepted
- Date: 2026-12-15

## Decision

**Tabs.** The Paycheck screen has four tabs: **Money in · Bills · Allowances · Purchases** (`/paycheck/money-in`, `/paycheck`, `/paycheck/allowances`, `/paycheck/purchases`). The old `/paycheck/spending` address opens Allowances. Allowances shows the short-paycheck banner, each allowance card, and mini budget cards. Purchases is the list of purchases. Mini budgets appear only on Allowances; the separate "Set aside" list under Bills was removed (the summary still has a Set aside line). Savings stays on Bills.

The old `SpendingTab` was split into `AllowancesTab` and `PurchasesTab` (reuse step c).

## Why

One long Spending tab made it hard to see the allowance picture without scrolling past every purchase, and mini budgets showed up in two places.

## Options rejected

- **Collapsible sections on one tab:** still one long scroll, and harder to link to directly.
