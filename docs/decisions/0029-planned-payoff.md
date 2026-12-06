# 0029 – Planned payoff for one paycheck

**Decision:** Any bill or debt payment in a paycheck can be marked "Planning to pay this off" from its details sheet. It stays in the list, greyed out with a "Payoff planned" badge, but it's left out of that paycheck's money out.

**Why:** When we plan to pay off something (like a credit card) with other money, it shouldn't eat into this paycheck — but we don't want it gone from the budget until it's actually paid off.

**Details:**

- Stored per bill, per paycheck (`plannedPayoff`, added in schema version 6). Other paychecks aren't affected.
- Left out of: the paycheck summary and bills total, past paycheck totals, bill balancing, auto-pay, and the overdue and due-soon lists.
- Moving the bill to another paycheck turns the plan off, since it was only for the old paycheck.
- Marking it paid keeps the plan, so the payment still doesn't count against this paycheck.

**Rejected alternative:** Pausing the whole bill or debt — simpler, but it would hide future payments we still expect to make.
