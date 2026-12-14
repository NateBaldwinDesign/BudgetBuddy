# 0042 – Savings goals have a regular amount, checked off on each paycheck

**Decision:** Savings is its own nav tab (Paycheck, Bills, Debts, Savings, Allowances, More); Income moves into More. Each goal can have a **regular amount** saved each paycheck or each month (monthly uses the same split / 1st / 2nd paycheck choice as allowances). On the Paycheck screen's Bills tab, a **Savings** list shows each goal's amount with a check; checking it records "Saved from paycheck" and adds it to the goal. Planned savings lower "Left in paycheck" (a **Savings** line in the summary) until the paycheck ends, then only what was really saved counts. Each goal has its own page showing when it'll be reached and what to save to hit its target date.

**Data:** Schema version 11 adds `regularAmountCents`, `frequency` (`paycheck` | `month`), and `monthPaycheck` (`split` | `first` | `second`) to savings goals, shown at the end of the Savings Goals sheet tab as **Regular Amount**, **Per**, and **Month Paycheck**. Planned amounts are worked out on the fly, not stored; a check-off is one savings activity row with the predictable ID `goal_<goalId>_<periodId>`. Only the device that makes the change moves the balance (same as debts, decision 0011).

**Rejected alternative:** Making goals a kind of bill with occurrence rows. It would mix savings into bills, categories, and the bill-balancing suggestions.
