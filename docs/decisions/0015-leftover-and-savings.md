# 0015 – Leftover money, savings goals, and money locations

## Decision

- **Leftover** for a finished paycheck = money in − bills − planned expenses − purchases logged in that paycheck.
- When a paycheck has ended and no one has decided yet, the app asks (after the first sync, so a choice made on the other phone arrives first). Choices:
  - **Roll over:** adds an income entry ("Left over from Dec 4 paycheck") to the next paycheck. A shortfall is carried as a negative entry ("Short from …"), so income amounts may now be below zero.
  - **Save it:** adds the money to a savings goal (or starts a "Savings" goal if there are none).
  - **Leave it:** nothing moves.
  - Closing the sheet means "ask me later" (next app open).
- The choice is saved on the pay period (`leftoverChoice`, `leftoverAmountCents`, `status: closed`).
- **Savings goals** keep their balance on the goal. Each add/take-out is recorded in Savings Activity and updates the balance, the same way debt payments update a debt balance.
- Rollover and savings entries use fixed ids (`rollover_<periodId>`, `leftover_<periodId>`), so if both of us answer at once the money is not counted twice.
- **Money locations** store a nickname and balance only — never account numbers.

## Why

- Keeps the decision in one place that syncs to the sheet, so we only get asked once between two phones.
- A stored goal balance is readable in the sheet without formulas.

## Options rejected

- **Calculating goal balances from all activity** every time: always correct, but the sheet's Savings Goals tab would show no balance. Trade-off accepted: if both of us add money to the same goal at the very same moment, the balance can conflict and the app will ask which to keep.
- **Splitting a GoalProgress part out of DebtCard:** the shared part is just `ProgressMeter`, which both cards already reuse directly.
- **A new MoneyLocationRow component:** `ListRow` already fits.
