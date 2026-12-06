# 0036 – Balance just the paychecks you pick

**Decision:** The Balance my bills page lists the upcoming paychecks (this one and the next five) as checkboxes, all checked to start. Unchecking some balances bills only between the checked ones; bills in unchecked paychecks stay put and nothing moves into them.

**Details:**

- At least 2 paychecks must be checked; otherwise the page says "Pick at least 2 paychecks to balance."
- The existing rules still apply: never past the due date + grace period, and no more than the balancing window (6 paychecks) early, counted across all paychecks, even the unchecked ones in between.
- When there are only 2 paychecks, the picker is hidden.

**Rejected alternative:** Picking exactly two paychecks with two dropdowns — checkboxes allow two or more and keep the current "balance everything" as the default.
