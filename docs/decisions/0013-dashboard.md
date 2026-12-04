# 0013 – Home dashboard (replaced by 0022)

**Decision:** Home is a single scrolling dashboard for the current pay period, in this order: a status banner ("On track", "Keep an eye on things", or "Danger zone" with plain reasons), the paycheck summary, unpaid & overdue bills, bills due in the next 14 days, spending limits, debt payoff progress, and the total in our money locations.

- Danger: planned spending is more than money in, a limit is at or over 98%, or a bill is past its grace period.
- Watch: under 10% of income free to spend, a limit at 90%+, or a bill past due but still inside its grace period.
- Overdue and upcoming lists look across all pay periods and can be checked off right there.
- Sections with nothing to show (limits, debts, money locations) are hidden; overdue and upcoming say "Nothing…" instead.

**Why:** The most important question ("are we OK this paycheck?") is answered first, with the reasons, before any detail. Reusing the paycheck summary, bill rows, limit cards, and debt cards keeps it consistent with the other tabs.

**Rejected:**

- A grid of number tiles: quicker to scan on desktop, but hides the "why" and crowds a phone screen.
- Repeating the paycheck tab's full bill list: too long; Home shows only what needs attention.
