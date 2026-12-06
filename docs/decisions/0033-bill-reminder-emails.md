# 0033 – Bill reminder emails from Apps Script

**Decision:** A Google Apps Script (`apps-script/billReminders.gs`) attached to the spreadsheet emails both of us each morning about unpaid, non-auto-pay bills due within 3 days.

**Why:** Manual bills are the ones most likely to be missed. The app has no server, so an Apps Script running inside the spreadsheet is the simplest way to send email without new services, costs, or stored logins.

**Details:**

- Reads the Scheduled Bills, Bills, and Debts tabs by header name, so reordered columns still work.
- Skips bills that are paid, removed, set as a planned payoff, or on auto-pay. Uses the actual amount when there is one.
- No email when nothing is due. Runs under the spreadsheet owner's Google account after a one-time permission prompt.
- The script's logic is unit tested by loading the file's text in Vitest (`src/test/billRemindersScript.test.ts`).
- AGENTS.md scope updated: push notifications stay out of scope, but this email is allowed.

**Rejected alternative:** Web push notifications from the PWA — needs a server to send them and is unreliable on iPhone home-screen apps.
