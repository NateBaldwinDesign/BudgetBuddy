# 0054. Planned money and paycheck reminders

- Status: accepted
- Date: 2026-12-15

**Amended by [0055](0055-mini-budget-reserves-and-linked-savings.md):** linked mini
budgets share canonical Savings Plans rather than a second reservation. Dated transfer
increments preserve actual backing. Reminders exclude already-spent standalone reserve
and duplicate linked funding; historical corrections require source safeguards.

## Decision

The paycheck summary remains a plan, not a live bank balance. Expected income and reserved
outgoings count before their real-world movements are completed.

Savings reservations live in a separate **Savings Plans** entity and sheet tab. Positive
reservations reduce the paycheck's remaining money once, whether planned or transferred.
Only recorded transfers affect a goal's saved balance and Savings Activity. Reservations
remain in their original paycheck after it ends until explicitly cancelled.

Recurring plans use predictable goal/paycheck IDs and freeze when the current paycheck is
activated after loading and the first sync (or from loaded local data offline). Future
paychecks may preview recurring amounts. Existing actual paycheck contributions are preserved;
today's schedules are not used to invent unfinished historical contributions.

New savings entries default to planned. Each entry has a transferred/not-transferred choice,
not a partial-transfer input. Revising a completed amount requires an explicit new status
choice. Previously recorded money remains recorded until the user explicitly corrects or
reverses it; the reminder reports only the additional amount still needed.

Paycheck-funded mini budgets track planned, transferred, no transfer needed, or legacy
untracked status. Their funding amount reserves money regardless of movement. Untracked
current-paycheck funding asks the user to check its status, without claiming it was unmoved.
Older untracked funding does not create a backlog of speculative reminders. Savings-funded
mini budgets keep their existing withdrawal behavior.

A planned mini-budget revision cannot fall below money already marked moved. The user must
explicitly choose Transferred to correct the recorded total, rather than silently making
already-moved money available in checking again.

The summary adds pending subnotes beneath Savings and Set aside, following the existing
unreceived-income note. One collapsed **Still to do** disclosure below the summary contains
positive unreceived income (including future expected dates), pending transfers, and unpaid
manual bills due today or earlier. Auto-pay and future bills are excluded. Grace periods
do not delay this reminder. Incoming and outgoing amounts are never combined into one total.

Opening a reminder opens the actual entry without marking it received, paid, or transferred.
The current paycheck has one link to unfinished earlier-paycheck items. This replaces the
separate earlier-overdue list, without changing balancing or setup notices.

Closing a paycheck with unfinished items offers Review or Continue anyway. Neither completes
tasks. **Save it** reserves the leftover as a planned savings entry rather than silently
recording a bank transfer. Closing and leftover-plan creation are saved together locally.
Stored rollover choices are not silently recalculated by later amount edits.

Refresh the installed app on both phones when deploying this change. Older apps do not
understand Savings Plans and can display or rewrite an outdated read-only summary, although
they do not delete the separate reservations. There is no retroactive remote version lock
in older releases; the existing service-worker update flow remains responsible for updating them.

This supersedes the ended-paycheck treatment of implicit savings in decision 0042, the
completed-only savings entry in 0050, and immediate leftover saving in 0015 for newly recorded
entries. It retains decision 0052's tabs and Add menu and decision 0051's overspend accounting.

## Why

A balanced budget is not proof that expected money arrived or reserved money was moved.
Separate reservations and actual activity prevent inflated savings balances, released
unfinished reservations, and misleading “On track” wording. A single expandable reminder
keeps important follow-through visible without another dashboard or a permanent full banner.

## Options rejected

- Toast-only reminders: important tasks disappear before they are finished.
- One full banner per category: repeats the tabs and adds clutter.
- Pending entries in Savings Activity: incorrectly treats planned funds as actually saved.
- Automatic completion on open or paycheck close: hides the very tasks being tracked.
- Partial-transfer forms, bank integrations, and live account-balance guarantees: outside
  this enhancement's scope.
