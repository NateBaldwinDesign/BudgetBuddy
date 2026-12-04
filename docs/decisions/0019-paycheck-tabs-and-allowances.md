# 0019 — Paycheck tabs, moving one bill, and Allowances

## Decision

- Each bill on the Paycheck page has a **⋯ menu** to move it to the previous or next paycheck. Only the paycheck changes; the due date stays the same, and the bill is locked so balancing won't move it back. A late move is allowed but warns "Would be paid late". Paid bills can't be moved.
- When the previous paycheck has already ended, the menu offers **Paid by previous paycheck** instead of moving there. It moves the bill to that paycheck, locks it, and marks it paid (dated that paycheck's last day unless a paid date was already recorded). This is for a bill we paid early but forgot to check off.
- The Paycheck page has three tabs: **Money in** (`#/paycheck/money-in`), **Bills** (`#/paycheck`, opens by default) and **Spending** (`#/paycheck/spending`, allowances and purchases for that paycheck). Tapping an allowance there changes it **for that paycheck only**.
- The Spending page is replaced by **Allowances** (`#/allowances`): each category and its usual amount per paycheck. Changing a usual amount affects this paycheck and future ones; ended paychecks keep the old amount.
- Old links redirect: `#/spending` → `#/paycheck/spending`, `#/more/categories` → `#/allowances`. The tab bar is Home · Paycheck · Bills · Income · Allowances · More (changed in 0022).

## Why

Nate found the Bills/Spending split fragmented: spending is always per paycheck, so it belongs next to that paycheck's bills. Builds on 0017 (wording) and 0018 (Bills and Income pages).

## Rejected alternative

Keeping a separate Spending page and linking to it from the Paycheck page. It keeps two places to look at one paycheck's money.
