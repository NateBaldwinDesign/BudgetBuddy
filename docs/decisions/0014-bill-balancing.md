# 0014 – Bill balancing

## Decision

- "Balance my bills" lives on the Bills page and opens its own page (`#/bills/balance`).
- It looks at the current paycheck and the next five (about 3 months; raised from four paychecks because a light paycheck at the edge couldn't pull bills from later ones), and tries to make each paycheck's bill
  total (bills + debt payments, not planned expenses) about the same.
- Hard rules, checked by a randomized test:
  - Never move a bill to a paycheck that starts after its due date plus grace days.
  - Never move a bill more than `balancingWindow` paychecks early (default 2).
  - Never move paid or already-moved (locked) bills, or into a paycheck that has ended.
- The suggestion is the better of two tries (start from today's placement, or place the biggest
  bills first), each polished with single moves and swaps. Unneeded moves are dropped, and ties go
  to fewer moves.
- Accepting a move changes only the paycheck the bill is paid from, and locks it so schedule edits
  don't move it back. The due date stays the same.
- Nothing is applied automatically. Every move is a checkbox, checked by default.
- The suggested-move rows reuse `Checkbox` (step a) instead of a new `ProposedMoveRow`.

## Rejected

- **An exact (try every combination) solver:** too slow on phones as bills grow, and the gain over
  the two-try approach is tiny for a household budget.
- **Applying the balance automatically:** the brief says we always review first.
- **A bottom sheet instead of a page:** the review has a chart and a list, which is cramped in a
  sheet on small phones, and a page can be linked to.

## Home page reminder (added)

- Home shows a yellow "Some paychecks are uneven" banner with a "Review and balance paychecks now"
  button (to `#/bills/balance`) when balancing would move a bill into or out of this paycheck or
  one of the next two (`needsBalancingSoon`, `BALANCE_ALERT_PAYCHECKS = 2`).
- It can't be dismissed; it goes away once there's nothing left to move for those paychecks.
- Reuses `StatusBanner` (step b: added optional `title`, `message`, and `action`).
