# 0052. Paycheck tabs, filters, skipping an allowance, and one Add menu

- Status: accepted
- Date: 2026-12-15

## Decision

**Tabs.** The Paycheck screen has four tabs: **Money in · Bills · Allowances · Purchases** (`/paycheck/money-in`, `/paycheck`, `/paycheck/allowances`, `/paycheck/purchases`). The old `/paycheck/spending` address opens Allowances. Allowances shows the short-paycheck banner, each allowance card, and mini budget cards. Purchases is the list of purchases. Mini budgets appear only on Allowances; the separate "Set aside" list under Bills was removed (the summary still has a Set aside line). Savings stays on Bills.

The old `SpendingTab` was split into `AllowancesTab` and `PurchasesTab` (reuse step c).

**Filters.** Bills and Purchases reuse `ListFinder` (search box, "Showing X of Y", Clear filters). Bills search the name, category, and note, and add a Category dropdown (only categories used in this paycheck) next to the existing paid/auto-pay chips; chip counts follow the search. Purchases search the place, note, and allowance, and add an Allowance dropdown (allowances used in this paycheck, plus Non-budget spending). The Purchases total shows the total of the purchases shown. A dropdown is hidden when it would offer only one choice. Filters are not saved; they reset when you leave the tab.

**Skipping an allowance.** The per-paycheck amount sheet has **Skip this paycheck** (or **Skip December** for a monthly allowance, which covers the whole month). It saves a $0 limit for just that paycheck or month — the usual amount is untouched — and **Use usual amount** undoes it. On Allowances, a $0 allowance with nothing spent moves out of the card list into a small "Skipped this paycheck" list (tap one to bring it back). If a purchase is still logged to a skipped allowance, its card comes back and shows as over, exactly like any $0 budget with spending.

**One Add menu.** The floating **Purchase** button became **+ Add**, which opens a menu: **Purchase** · **Transfer to savings** · **One-time bill** (hidden on a paycheck that has ended) · **Add money to _mini budget_** (one per mini budget open this paycheck; opens its page, where money is added) · **Money in** (the page's one-off income sheet). Each item opens an existing sheet: `PurchaseSheet` (now with `initialKind`), the one-time bill sheet split out of Bills into `OneTimeBillSheet` (step c), and `IncomeForm`. `ActionMenu` gained an optional `trigger` button and `placement` (step b). `AddPurchaseButton` was removed.

## Why

One long Spending tab made it hard to see the allowance picture without scrolling past every purchase, and mini budgets showed up in two places.

## Options rejected

- **Collapsible sections on one tab:** still one long scroll, and harder to link to directly.
