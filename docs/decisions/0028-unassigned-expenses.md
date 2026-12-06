# 0028 – Unassigned expenses

**Decision:** A purchase can be logged without an allowance. It shows in the Spending list as "Unassigned expense" and comes straight out of "Free to spend" on the paycheck summary (as its own "Unassigned expenses" line). It can be assigned to an allowance later by editing it.

**Why:** Some spending doesn't fit any allowance, but it still uses up this paycheck's money.

**Details:**

- Stored as `allowanceId: null` (added in schema version 6). The "Allowance" chips in the purchase form end with an "Unassigned" choice; you still pick one on purpose, so nothing is unassigned by accident.
- Once assigned, the purchase counts against that allowance instead (the allowance's amount is already in "Everyday spending"), so it's never subtracted twice.
- Leftover at the end of a paycheck already subtracts every purchase, so it needs no change.

**Rejected alternative:** Saving a purchase with no chip picked as unassigned — one fewer tap, but easy to do by mistake.
