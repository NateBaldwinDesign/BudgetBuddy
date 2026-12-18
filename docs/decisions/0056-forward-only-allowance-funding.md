# 0056 — Move monthly allowance funding without changing history

## Decision

Use **Paycheck → Allowances → Move allowance funding** to move one or several
single-funded monthly allowances. Every action chooses **Just this funding** or
**This and future funding**, followed by a preview. Recurrence stays monthly;
the destination chooses the first, second, or last paycheck of each month.
Earlier and closed source/destination paychecks cannot participate.

Opening one of these allowances from a paycheck offers the same command as
**Move to next paycheck** and **Move to previous paycheck**, alongside Skip. It
moves the funding for the allowance period being viewed to the neighboring
paycheck, with the same scope choice (one-time only when the move crosses
months) and preview. A neighbor that has ended or closed shows its button off
with the reason. Skip ($0 for that paycheck or allowance period) stays
available for every allowance.

Do not globally edit an existing allowance's `monthPaycheck` or frequency to
shift funding. Those remain its legacy configuration. New allowances can still
choose their initial configuration; split and per-paycheck allowances retain
their existing behavior.

## Accounting

Monthly windows have stable allowance/month identities. A dated, complete
`Allowance Funding Changes` command records placement, original funding,
protected purchase coverage, unused funding, parent references, and scope.
Already-recorded purchases keep their source coverage and direct paycheck
charges, including purchases recorded for future paychecks. Only unused funding
moves. Source funding and purchase charges before the effective boundary remain
unchanged.

New purchases use funding available in their paycheck, never a later source.
Their coverage is persisted. Deliberate purchase edits invalidate their old
financial anchor; merchant/note edits do not. A paycheck ending does not release
money still covering an active monthly window. At renewal, only unused cash is
released forward; spending limits reset rather than accumulate.

All totals, carryover, cards, closure, and generated summaries use the same
resolver. The preview shows allowance deductions and carryover separately:
moving funding can leave a later paycheck's final balance unchanged.

## Saving and conflicts

Preview is read-only. Apply re-reads a validated snapshot inside one IndexedDB
transaction, rejects stale input, and saves one complete command plus its outbox
entry. Repeating the same apply is idempotent. UI publication follows commit.
An incomplete source, purchase anchor, or conflicting command blocks affected
balances and closure instead of guessing.

Different command rows can compete for the same allowance branch. Detect these
domain conflicts after complete pulls; never pick by timestamp or row order.
The shared issues view retains both complete proposals. Resolution creates a
new, revalidated forward-only command. A choice that would change spent money
or a closed source remains blocked with an explanation.

Schema v17 and IndexedDB v6 add the empty command table and optional nullable
Purchase coverage. Migration does not move funds, rewrite purchases, alter the
paycheck calendar/budget start, or make household corrections. The new Sheet
tab is created on sync; the Purchase column is appended.

## Rejected alternatives

Global first/second schedule edits recalculate history. Independent positive and
zero limit overrides lose source identity. Copying through year-end overwrites
explicit future exceptions. Allowing unrestricted undo of consumed funding
would return spent money. None is used.

## UX and boundaries

The persistent paycheck-level action works even when no allowance card appears
on the destination. Existing controls and BottomSheet are reused; the new view
is composition step f. Existing allowance editing is enhanced at step b.
Collisions and ambiguous recurring cross-month moves are blocked. A neighboring
one-time cross-month move can preserve both monthly obligations.

No live workbook edits or new dependencies are required for implementation.
