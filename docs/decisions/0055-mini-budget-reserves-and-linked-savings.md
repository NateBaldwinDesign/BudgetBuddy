# 0055. Mini budget targets, dated reserves, and linked savings

- Status: accepted
- Date: 2026-12-17
- Amends: 0043, 0051, 0054

## Decision

A mini budget has an optional **Spending target**, independent of money reserved for it.
Every purchase reduces lifetime spending progress. Only its uncovered part uses its own
paycheck. A target, a line plan, or a savings goal target never creates spendable money.
Clearing a target does not rescale lines or turn the target into zero.

`accountMiniBudgets` is the shared, side-effect-free source-lot replay for purchases,
reserve snapshots, paycheck deductions, releases, and actual savings consumption.

For each purchase, integer cents are conserved:

`purchase = eligible reserve used + direct paycheck spending`

For each funding lot:

`added = consumed + released + detached + remaining`

Paycheck allocations start in their selected paycheck and cover that whole paycheck,
regardless of entry order, and subsequent purchases. They never reimburse an earlier
paycheck. Unfunded spending is not negative reserve debt that later contributions repay.
Unused reserve survives the spending window and paycheck close.

Savings and other-money additions have their own dates and immutable exclusions for
already-recorded purchases. A same-day top-up cannot reimburse an existing purchase.
Additional money gets a new lot, not an increase backdated into an old deposit.
Explicit availability corrections require a consequence confirmation.

### One shared savings source

A mini budget may link to one dedicated savings goal; a goal cannot actively fund two
mini budgets. Linking captures only uncommitted opening money, from the link date,
excluding old purchases. Existing backing and opening funds cannot claim the same cents.

Linked paycheck allocations use the goal's canonical Savings Plan and count under
**Savings** once, never also under **Set aside**. A plan transfer fulfills that existing
source; it is not another contribution. Actual transfer increments retain dated lots.
Pending backing can cover planned spending without becoming actual saved money.

Actual linked purchases and releases create deterministic Savings Activity withdrawals.
Goal balances change by the difference from previously generated activity, not by
subtracting the purchase again on every replay. Future events do not change today's
actual balance. Source, purchase, goal, activity, and outbox changes commit together locally.

Unlinking preserves historical purchase coverage and spent savings, detaching only unspent
linked reserve. Goal plans remain goal plans. Closed-source reservation amounts are frozen:
later ordinary goal-plan increases cannot expand historical mini budget coverage.
Fulfillment of already-used original reservations is distinct from new funding.

### Release and corrections

Releasing money creates an explicit dated record with exact source allocations and a
current/future paycheck credit, or returns unused manual savings money to its original goal.
It never rewrites the original paycheck reservation. Oversized/unfunded releases and
ordinary edits below used or released source amounts are rejected with an explanation.
Historical financial corrections are not silent funding edits.

### Paycheck presentation

Purchases paid directly by the paycheck, including the consumed part of a standalone
same-paycheck allocation, appear under **Mini budget purchases**. The unused part of that
allocation appears under **Set aside**. Their combined deduction equals the original
allocation plus uncovered spending. Later consumption of an earlier reserve does not
reduce its originating paycheck's historical deduction.

**Released reserve** is a separate credit. App, carryover, and Sheet summaries use the same
terms. Unknown source availability is **Needs your choice**, not a trustworthy calculated
balance or a healthy status. A failed Sheet-summary refresh is visible.

For a second-paycheck monthly allowance whose originating funding cycle predates the
confirmed budget start (`budgetStartDate`, with legacy `anchorPayday` fallback), the
tracked paycheck counts actual spending once.
No prior reserve, new pay period, or second full monthly allowance is invented. Other
tracked monthly cycles keep their existing reset and funding behavior.

New-budget setup records the first tracked paycheck separately from the calendar anchor.
An empty Settings tab and positive imported allowance plans do not prove that an earlier
reserve existed. Such ambiguous monthly history requires **Confirm budget start**;
the selected existing paycheck is saved as shared metadata, not a balance correction.
Until confirmed, affected summaries and downstream carryover forecasts are not authoritative,
and paycheck closure is blocked. Changing that choice refreshes carryover immediately.
Structurally absent funding periods and explicit zero source overrides remain known unfunded
cases; deleted zeros do not establish funding history.

Calendar-overlap checks apply to paycheck references used by mini budget sources, purchases,
and releases. An unrelated imported or future calendar overlap must not block their balances.

### Storage and compatibility

Schema v16 and IndexedDB v5 add funding provenance, optional targets and dated transfer
lots, historical Mini Budget Savings Links, and Mini Budget Releases. Columns are appended;
typed ID/source arrays have explicit JSON conversion and validation.

Legacy purchases, amounts, dates, soft deletes, and pending edits remain intact. Targets
may be seeded from meaningful live line plans, never funding. Reliable same-ID manual
savings activity can establish availability; otherwise the source needs confirmation.
Legacy Other Money is one virtual lot, not also a duplicated funding row.

Reconciliation runs only on complete, validated source state after financial writes and
load/sync/conflict handling. It is not a render-time write. Remote Sheets writes are not
multi-entity transactions: incomplete arrivals or competing links require a visible choice.
Initialized refreshes keep open forms mounted while reading and validating the complete
snapshot. Invalid refreshes retain the prior rows but explicitly mark stores as errors;
they do not present stale data as a successful refresh.

Update both installed clients when releasing the new schema. A new version guard cannot
retroactively change already-deployed older clients. No migration repairs household data
or writes an inferred balance correction.

## Why

Lifetime funding let a future reservation reimburse past spending. Treating a target,
pending savings, actual savings, and paycheck cash as one pot crossed their meanings.
Source availability and conservation keep each cent's cost and timing explicit.

## Options rejected

- A lifetime funding pool: rewrites earlier paychecks when future money is added.
- Charging every purchase on top of every reservation: deducts funded purchases twice.
- A negative reserve that future funding pays back: silently reimburses old spending.
- A mutable goal balance as historical funding: double-counts generated withdrawals.
- Clearing links or editing original contributions to release money: loses provenance.
- Invented migration dates or an automatic balance correction: hides unresolved facts.
- A general ledger, bank integration, or separate savings-unreserve action: out of scope.
