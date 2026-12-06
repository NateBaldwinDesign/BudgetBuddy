# 0035 – One simple formula for what's left in each paycheck

**Decision:** The top of every paycheck uses one formula, with every line always counted:

> Money in − Bills − Allowances − Overages − Non-budget spending = **Left in paycheck**

This replaces "Left after bills", "Everyday spending", "Free to spend", "Over allowances" and "Unassigned expenses" (0028, 0034) and changes the planned-payoff math from 0029.

**Details:**

- **Money in** counts every paycheck and income entry, received or not (actual amount once known). A note shows how much hasn't arrived yet.
- **Bills** counts every bill, debt payment, planned expense and planned payoff in the paycheck, paid or not (actual amount once known).
- **Allowances** subtracts the full amount of every allowance.
- **Overages**: per allowance, spent − allowance, never below $0. A $0 allowance means all of its spending is an overage. Only shown when there is some.
- **Non-budget spending**: purchases with no allowance. Only shown when there is some. The Spending list labels these purchases the same way.
- "Planned payoff" shows a "Paying off" label and no longer changes any totals. Paying off a debt is like a bill in a paycheck budget, so it counts in Bills, the bank check, balancing suggestions, overdue/upcoming lists, auto-pay and reminder emails.
- Under "Left in paycheck", an "If debts are paid off" note adds back unpaid bills marked as being paid off: if the debt is paid off some other way, that payment isn't needed and the money is spendable again. Paid ones aren't added back, since that money is already gone.
- Allowance cards show spending as a percent of the allowance (left out for a $0 allowance).

**Rejected alternative:** Keeping a "Left after bills" subtotal above the allowances — two totals made it unclear which number to trust.
