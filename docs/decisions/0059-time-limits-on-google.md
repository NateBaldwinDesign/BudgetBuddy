# 0059. Time limits on Google, and catching up before the closing prompt

- Status: accepted
- Date: 2026-12-18

## Decision

- Every Google request gives up after **30 seconds** (counted as a dropped connection, so it
  retries and then shows the usual "try again" status).
- Waiting on Google's sign-in window gives up after **2 minutes**, so the next Reconnect tap
  opens a new window instead of waiting on a lost one.
- As soon as Reconnect succeeds, the status leaves "Not connected" and shows "Saving…" while the
  sync runs.
- After the app has been in the background, the closing prompt waits for a sync that started
  after the app came back, so a choice made on the other phone arrives first.
- The prompt's Review button asks the Paycheck page directly for the paycheck and its Still to do
  list, instead of putting `?period=…` in the address (which our router can't match: it showed
  "page not found").

## Why

Nate saw "Saving…" stuck until a reload, needed two or three Reconnect taps, and saw a
finished paycheck's closing prompt again on other devices after already answering it.

## Options rejected

- **Clearing "has synced" whenever the app is hidden:** would also re-run the once-per-session
  fill-in of upcoming paychecks and auto-pay.
