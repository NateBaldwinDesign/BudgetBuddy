# 0030 – Move an unpaid bill from a past paycheck to the current one

**Decision:** In a paycheck that has ended, each unpaid bill's "more" menu offers **Move to current paycheck**. This amends 0020, which kept past paychecks from moving bills at all.

**Why:** When a bill didn't get paid from an earlier paycheck, it still needs paying. Moving it forward puts it into the money we have now, instead of leaving it stuck in the past.

**Details:**

- Only unpaid bills can move, and only into the paycheck that includes today. Previous / next moves still aren't offered in ended paychecks.
- The due date stays the same, and the bill is locked in its new paycheck so balancing leaves it alone.
- Works for bills brought in from the old sheet (`hist-` items) too.
- Moving turns off "Planning to pay this off" (see 0029), since that was for the old paycheck.

**Rejected alternative:** Offering any paycheck as a target. More choices, but the only real need is "pay it now".
