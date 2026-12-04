# 0016: "This Pay Period" tab and two-person hardening

## Decision

- The app rewrites the **This Pay Period** tab after each successful sync, but only when its
  contents changed. It shows bills, money in, spending limits, and a bottom line for the pay
  period that contains today, laid out like our old pay-period tabs.
- Amounts in that tab are written as formatted text (for example `$75.00`) because the tab is
  for reading only. The data tabs keep real numbers.
- If writing the tab fails, saving still counts as done. The tab catches up on the next sync.
- A sync is marked "done" only after the downloaded data is loaded into the app. Before this
  fix, a newly connected phone could fill in pay periods from empty data and add a wrong
  pay period to the shared sheet.
- Two-person syncing is covered by unit tests (two phone databases sharing one sheet) and one
  browser test (two browsers editing the same bill while offline).

## Why

The summary tab keeps the sheet readable for anyone who opens it directly, without making it a
second place to edit data. Testing with two real "phones" found an ordering bug the
single-phone tests could not.

## Options rejected

- **Rewrite the tab on a timer:** extra Google requests for no benefit.
- **Live formulas in the tab:** fragile if someone edits the data tabs by hand, and harder to
  keep matching the app's own math.
