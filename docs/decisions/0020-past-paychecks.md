# 0020 — Past paychecks from the old sheets

## Decision

- Old pay-period tabs can be brought in as **past paychecks**, not just as setups. Each row keeps its amount and paid / not paid exactly as the sheet had it.
- Past rows link to their own hidden items (ids start with `hist-`), never to current bill or debt setups. That way debt balances, auto-pay, and the Bills page don't change.
- Imported rows that weren't paid are marked so auto-pay won't check them off later. The app shows what the sheet said.
- Money balances are **per paycheck**. `moneyLocations` gained a `periodId` (blank = where our money is now). This is data version 2.
- Sync now adds any column the app needs, but an older sheet lacks, at the **end** of that tab's header row.
- Past paychecks are listed under **More → Past paychecks**. The Paycheck page arrows also step back to them. You can fix amounts and mark bills paid there, but you can't move bills (except forward into the current paycheck — see 0030), and balancing never touches them.
- Old tabs are brought in from **More → Past paychecks → Bring in old pay-period tabs**. Each tab picks which past paycheck it belongs to (the closest date is chosen for you). A saved balance list per paycheck shows as "Where our money was" on the Money in tab.

## Why

Nate wants to check the import against his sheet by eye, and to look back at past paychecks as time goes on.

## Rejected alternative

Linking past rows to current bill setups by name. One wrong match would change a debt's balance or auto-pay status.
