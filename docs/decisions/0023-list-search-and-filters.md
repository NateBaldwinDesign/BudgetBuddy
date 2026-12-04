# 0023 – Search and filters on list pages

**Decision:** List pages (Bills, Debts, Allowances, and future lists) show an always-visible search box with filter chips and menus underneath, built from the `ListFinder` pattern. Bills and Debts share `ScheduledItemFinder` (Type — Bills only — · Auto-pay vs. Pay myself · Category · How often). Allowances filter by usual amount set or not and Flexible vs. Must-have. Search matches every typed word in names and notes, ignoring capitals and accents.

**Why:** The lists are getting long, and Nate asked for a quick way to find and narrow items on every list page.

**Details:**

- Filters reset each visit (not remembered).
- "Showing X of Y" is announced to screen readers; "Clear filters" appears only when the list is narrowed.
- Not added to the Paycheck page's Bills tab, which is already short and per paycheck.

**Rejected alternative:** A filter button that opens a sheet — hides the options behind an extra tap on a phone.
