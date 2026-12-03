# 0012 – Importing old pay-period tabs

**Decision:** We import old Google Sheets pay-period tabs from CSV files (downloaded or pasted), not by reading the old spreadsheet directly. The app guesses each bill's schedule from its dates across all tabs, then shows a review list. Nothing is saved until we press Import.

- Bills: checked by default unless a bill or debt with the same name already exists.
- Schedule guess: every gap 13–15 days → every 2 weeks; otherwise monthly on the most common day.
- Amounts that differ between tabs become "estimated", using the latest amount.
- Spending limits, one-time items (the MISC section), and money balances come from the latest tab only. Limits apply to every paycheck. One-time items start unchecked.
- Unknown category names are created by default, or can be matched to an existing category.
- Money balances with the same nickname update the existing one.
- Credit-card payments come in as bills; they can be re-added as debts.

**Why:** The `drive.file` permission only lets the app open files it created, so it can't read the old spreadsheet. CSV keeps the permission narrow and works offline.

**Rejected:**

- Asking for wider Google Drive access to read the old sheet: broader permission than we need.
- Importing every tab as history: lots of old data with little value for planning ahead.
