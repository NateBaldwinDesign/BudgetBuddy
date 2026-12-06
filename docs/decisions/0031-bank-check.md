# 0031 – Bank check on the current paycheck

> **Replaced by [0038](0038-correctable-carryover.md):** the bank check was removed.

**Decision:** The current paycheck's summary compares what's in the bank with what the paycheck still needs. It says "Extra $X you can budget", "Behind $X — time to catch up", or that they match. It only compares — it never changes the budget.

**Why:** If there's extra money, we want to know so we can budget it. If we're behind, we want to know so we can catch up.

**Details:**

- Bank = the current balances on **Where our money is**, only for places with "Count in the bank check" turned on (`countsTowardBudget`, schema version 6; on by default).
- Still needed = unpaid bills this paycheck (not counting planned payoffs, see 0029) + allowance money not spent yet. An overspent allowance counts as nothing left.
- Money not received yet is left out, since it isn't in the bank.
- Shown on the current paycheck only, because balances are what's in the bank today. Hidden when no places are counted.
- The math is shown under the result so it's easy to check by hand.

**Rejected alternative:** Turning extra money into budget automatically. It would change the plan without asking.
