# 0048. Safe yearly pay-calendar imports

- Status: accepted
- Date: 2026-12-14

## Decision

Calendar imports are scoped to one explicitly chosen year and require a read-only
preview followed by confirmation. The default is next year. Invalid lines and
out-of-year dates must be corrected, not silently discarded.

Current and past periods and periods starting outside the selected year cannot
be changed by an import, including their end dates. A missing payday that would
extend a protected period blocks the import. Matching periods keep their IDs
and are not rewritten.

Only unused future periods can be changed or soft-deleted. Any existing linked
budget entry, including an expected paycheck or an unpaid bill, protects its
period. Paid and locked bills, income, purchases, spending limits, savings,
mini-budget funding, recorded balances, and period-level corrections remain
untouched. Previously removed periods are not automatically restored. Monthly
allowances and savings also block changing an existing month's set of paychecks,
because that would redistribute its budget even on unchanged periods.

The preview lists period changes and new scheduled income and bill entries.
New entries use the existing schedule generators and predictable IDs. Imports
never run the global bill/income reassignment helpers or bill balancing.
Importing the same calendar again makes no writes.

Confirmation re-reads validated local data and rejects a stale preview or a
changed calendar day. The approved period changes, new scheduled entries, and
outbox changes are saved in one IndexedDB transaction. Stores are updated only
after it commits. The ordinary local-first sync and conflict rules still apply;
the Google Sheets API does not provide an atomic transaction across a whole
multi-tab sync.

## Why

Previously, pasting next year's dates replaced every future period, including
the remaining dates in the current year, and extended the current period to the
first pasted date. A global reassignment then changed existing bill assignments.
Correcting dates afterward could not reliably recover those assignments.

The conservative behavior is deliberate: an already-budgeted future paycheck
may need separate editing before a different calendar can be imported. The
import must explain that conflict rather than silently erase or rearrange work.

## Options rejected

- A warning on the old replace-all behavior: it still permits the original loss.
- Automatically shifting already-budgeted paychecks, including expected income
  and unpaid bills: reserved for a separately designed, explicitly approved flow.
- Restoring the entire spreadsheet or automatically balancing bills to make
  totals look right: neither is part of adding a calendar.
