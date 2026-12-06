# 0027 – Bills every few months

**Decision:** Month-based schedules can repeat every 1–12 months (for example every 2 months), not just quarterly, twice a year, or yearly. The schedule picker has a new "Every few months" choice, and every month-based choice shows an "Every how many months" box.

**Why:** Some of our bills come every other month.

**Details:**

- Same stored shape (`everyFewMonths.months`), just a wider range, so no data upgrade is needed. Older app versions would flag a 2-month bill as a sheet problem until updated.
- Quarterly, Twice a year, and Yearly keep their familiar wording.

**Rejected alternative:** Adding only an "Every 2 months" choice — simpler, but we'd be back here for the next odd bill.
