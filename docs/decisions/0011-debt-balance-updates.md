# 0011 – Debt balances update from payments

**Decision:** When a debt payment is marked paid (by hand or auto-pay), Budget Buddy estimates the new
balance: it adds one payment period of interest (balance × APR ÷ payments per year), then subtracts
the payment. Un-marking or correcting the amount reverses and re-applies it. Only the device that
made the change adjusts the balance; syncing a partner's change never adjusts it again. The balance
can always be corrected by hand on the debt.

Payoff progress is shown as "paid in Budget Buddy ÷ (paid + balance left)", so no starting balance
needs to be stored.

**Why:** No bank connections (manual entry only), so the app can't know the real balance. An
estimate that's easy to correct keeps the payoff date useful without extra typing.

**Rejected:**

- Ask for the new balance after every payment – too much typing for something predictable.
- Store an original balance for progress – extra field that's often unknown for older loans.
