# 0050. Record savings from purchase entry

- Status: accepted
- Date: 2026-12-14

## Decision

The Purchase entry sheet offers **Purchase** (the default) and **Transfer to savings** for new entries. A savings transfer asks for an amount, existing savings goal, date, and optional note. It records money already moved by the user; it does not move money at a bank.

Transfers use the existing Savings Activity record for that goal and paycheck (`goal_<goalId>_<periodId>`, decision 0042). Each transfer adds to the saved total and the goal's balance. The record keeps the latest transfer date and latest nonempty note; it is a paycheck total, not a separate history row for every transfer. Unchecking the goal's Saved control reverses that paycheck's full saved total, as before.

The date determines the paycheck. Actual saved money replaces the planned savings amount for that goal, following the existing savings calculation; it is not deducted alongside the plan. No purchase is created, so the transfer does not use an allowance or count as spending. Goals without a regular savings amount work too.

The savings record, goal balance, and their outbox changes save in one local transaction. Stores update only after that transaction succeeds. A failed transfer stays open with its values and a visible error; submitting again is disabled while saving.

No schema version, sheet columns, dependencies, or bank-account fields change. Existing purchases cannot be converted into transfers in this flow.

## Why

One familiar entry point is faster than visiting Savings to record an extra contribution. Reusing the existing goal/paycheck total keeps the paycheck summary, savings check-off, carryover calculation, and Google Sheet consistent without a second transaction model.

[YNAB](https://support.ynab.com/transfer-transactions-a-guide-HJOsZz4Jj) and [Actual Budget](https://actualbudget.org/docs/transactions/transfers/) distinguish account transfers from spending. YNAB's on-budget account transfers do not reduce available budget money; Actual links both sides so transfers can be excluded from spending reports. Budget Buddy instead follows the requested paycheck behavior: savings reduce what is left in that paycheck.

## Options rejected

- **A Savings allowance:** would incorrectly count transfers as purchases and spending.
- **A separate Add to savings button:** duplicates entry points rather than enhancing the familiar purchase flow.
- **A full account-transfer ledger:** adds account management and new data shapes beyond this request.
