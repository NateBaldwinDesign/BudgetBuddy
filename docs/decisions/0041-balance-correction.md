# 0041 – Balance correction is its own setting on each paycheck

**Decision:** Each paycheck has a **Balance correction**: "we have $X more/less than expected." It is not a bill, spending, or an allowance. It sits in a small row between the summary and the tabs (Apply correction / Edit correction), shows as a "Balance correction" line in the summary when set, and changes that paycheck's "Left in paycheck", which then carries into later paychecks through "From last paycheck."

**Data:** Schema version 10 adds `balanceCorrectionCents` to pay periods (above zero = more, below zero = less, null = none), shown in the Pay Periods sheet tab as **Balance Correction**.

**Rejected alternative:** Keeping a "Balance correction" bill. It mixed corrections into bills, and a repeating bill put amounts in future paychecks.
