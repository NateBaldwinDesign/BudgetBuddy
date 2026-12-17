# 0040 – Allowances can be per paycheck or per month

**Decision:** Each allowance has a **How often** setting: _Each paycheck_ (the default, and what every existing allowance stays as) or _Each month_.

**How a monthly allowance works:**

- A paycheck belongs to the month it **starts** in.
- The month's amount is split evenly across that month's paychecks, so "Left in paycheck" stays accurate. Leftover cents go to the earliest paychecks so the parts add up exactly. In the one or two months a year with three paychecks, each sets aside a little less.
- Spending is tracked against the **whole month**: the Spending tab shows "Groceries · December" with the month's total and what's left this month.
- Overspending counts against the paycheck where the month went over its limit (and isn't counted again later).
- "Change for December" sets a this-month-only amount. It's stored on the month's first paycheck.
- Changing the usual amount keeps months that already ended as they were.
- "Trim flexible allowances" suggestions only trim per-paycheck allowances.

**Data:** Schema version 8 adds `frequency` (`paycheck` | `month`) to allowances, shown in the Allowances sheet tab as a **Per** column (Paycheck / Month).

**Rejected alternative:** Giving the whole monthly amount to the month's first paycheck — simpler, but it makes that paycheck look short and the others look rich.

## Update: choosing the paycheck

A monthly allowance can go entirely on the **1st** or **2nd** paycheck of the month (stored as
`monthPaycheck`, sheet column "Month Paycheck": 1st / 2nd / Split). In effect this makes it an
"every other paycheck" allowance that stays anchored to the month. In the 1–2 months a year with
three paychecks, the extra paycheck sets nothing aside. If a month only has one paycheck so far,
"2nd" falls back to that one. "Split evenly" is kept as an option. Existing allowances migrate
to "Split" (schema 9); new monthly allowances start on "1st paycheck".

## Update: 2nd-paycheck allowances reset on their own paycheck

A **2nd paycheck** allowance's period now runs from a month's 2nd paycheck until the next
month's 2nd paycheck (for example Dec 19 – Jan 15), not the calendar month. Spending from
the month's 1st paycheck counts toward the previous allowance period, and going over never
carries into the next one — it only lowers that paycheck's "what's left". In months with
three paychecks, the extra paycheck stays in the current allowance period. The Spending tab
labels these with their dates ("Gas · Dec 19 – Jan 15"). "This month only" amounts are still
stored on the first paycheck of the month the allowance period started in, so no data changed.
**1st paycheck** and **Split evenly** keep using the calendar month (Split stays one shared
pool for the month).

**Rejected alternative:** strictly every two paychecks (13 times a year) — it drifts away from
the 1st/2nd paycheck of the month.

## Update: forward-only funding moves

Decision [0056](0056-forward-only-allowance-funding.md) adds effective-dated
funding moves for single-funded monthly allowances. Existing legacy placement
is not edited globally. Managed windows retain stable monthly identities,
protect recorded charges, and reset on their funding dates. Split allowances
and unchanged legacy windows keep the behavior above.
