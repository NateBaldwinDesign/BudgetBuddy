# 0032 – Check pasted sheet rows against the app

**Decision:** A read-only "Check against our sheet" page (More) accepts bill rows pasted from our hand-kept sheet (Due Date, Auto Pay, Amount, Company, Category, Paid) and compares them with one paycheck's bills, starting with the current one.

**Why:** While we move from the manual sheet to the app, we want a quick way to cross-check that nothing was missed or entered wrong.

**Details:**

- Tab-separated text (what Google Sheets copies) is read; comma-separated works too. The header row and rows with no company are skipped; unreadable rows are listed.
- Matching: same name and due date first, then same name, then one name containing the other.
- Results are grouped: different (sheet vs. app for amount, due date, paid, auto-pay), only in the sheet, only in the app, and matches.
- Nothing is saved or changed; fixes are made in the normal screens.

**Rejected alternative:** Importing the pasted rows to fix differences automatically — risks overwriting correct app data, and the old-sheet import already covers bringing data in.
