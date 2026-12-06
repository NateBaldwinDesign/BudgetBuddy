# Bill reminder emails

Each morning (around 7 AM), this little script checks your Budget Buddy spreadsheet and emails
you both a list of bills that **aren’t on auto-pay**, **aren’t paid yet**, and are **due within
3 days**. If nothing is due, no email is sent. It doesn't change anything in the sheet.

## Set it up (one time, about 5 minutes)

1. Open your Budget Buddy spreadsheet in Google Sheets.
2. Choose **Extensions → Apps Script**. A new tab opens with a code editor.
3. Delete what's in the editor, then copy everything in `billReminders.gs` and paste it in.
4. Near the top, change the two email addresses on the `REMINDER_EMAILS` line to yours.
   (To be reminded more or fewer days ahead, change the `3` on the next line.)
5. Click the **Save** icon (💾).
6. In the function menu at the top (next to **Debug**), pick **setUpDailyReminder**, then click **Run**.
7. Google asks for permission. Choose your account, click **Advanced → Go to (project name)**,
   then **Allow**. This lets the script read the sheet and send email from your account.

That's it. To test it right away, pick **sendBillReminders** and click **Run** — you'll get an
email if any manual bills are due soon.

## Turn it off

Open **Extensions → Apps Script**, pick **turnOffDailyReminder**, and click **Run**.
