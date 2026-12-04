# Research: reminders for bills due soon and spending warnings

Status: research only. Nothing here is built.

## The idea

Get a heads-up on your phone when a bill is due in a few days or a spending limit is nearly
used up, even when the app is closed.

## What phones can do

- **Android (Chrome):** installed web apps can show push notifications.
- **iPhone (iOS 16.4 and newer):** push notifications work only for web apps added to the Home
  Screen, and only after you tap "Allow". iOS 18.4 added a simpler kind ("declarative web
  push"), but it still needs a server to send the message.
- **The catch:** a push notification must be **sent by a server** at the right time. The phone
  can't wake the app up on a schedule by itself. (Chrome's "periodic background sync" is
  unreliable and doesn't exist on iPhone.) GitHub Pages only serves files; it can't run a
  schedule or send pushes.

## Options

| Option                                        | How it works                                                                                                                  | Cost                     | Effort     | Downsides                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| **A. Push notifications with a small server** | A tiny server (for example a Cloudflare Worker) checks due dates daily and sends pushes.                                      | Usually free at our size | High       | The server would need to read the budget, so it needs Google access. More to secure and maintain.                       |
| **B. Google Apps Script on the sheet**        | A short script attached to our own Google Sheet runs once a day and **emails** us about bills due soon or limits nearly used. | Free                     | Low–medium | Email, not a phone pop-up (though phone mail apps notify you). Lives in the sheet, outside the app's code.              |
| **C. Calendar file download**                 | The app makes a calendar file (.ics) of upcoming bills. You add it to your phone calendar once, and the calendar reminds you. | Free                     | Low        | Doesn't update itself; you'd re-download after big changes. No spending-limit warnings. Needs no new Google permission. |
| **D. App creates Google Calendar events**     | The app adds bill due dates to a shared Google Calendar.                                                                      | Free                     | Medium     | Needs a wider Google permission (calendar access), which goes against keeping access narrow.                            |
| **E. In-app only (what we have)**             | The Home page shows bills due soon and limit warnings when you open the app.                                                  | Free                     | None       | You have to open the app.                                                                                               |

## Recommendation

1. **Start with option C (calendar file).** It's the smallest change, needs no server and no
   new permission, and covers the most important case: bills coming due.
2. If you also want spending-limit warnings, add **option B (Apps Script email)** next.
   Everything stays inside your own Google account.
3. Avoid options A and D for now. They need a server or broader access to your Google account,
   which adds cost and security risk for a two-person app.
