# 0005. Google sign-in and permissions

- Status: accepted
- Date: 2026-12-03

## Decision

Google Identity Services token flow with only the drive.file scope (plus email for identification). The access token stays in memory; spreadsheet ID and signed-in email are kept in localStorage. After a reload the app shows local data right away and a one-tap "Reconnect" gets a new token without the account chooser (a token can't be fetched without a tap because browsers block Google's window). We chose this over keeping the token in sessionStorage. Google Picker lets the second person open the shared sheet, and lets either person reopen their own sheet on a new device or browser.

## Why

drive.file is the narrowest permission: the app can only see files it created or that the user picked. A static GitHub Pages site can't keep secrets, so no server-side tokens.

## Options rejected

- spreadsheets scope: can see every spreadsheet the person has.
- Firebase/Supabase auth backend: extra service, cost, and privacy surface.

## Only our accounts (added 2026-12-04)

The site is public on GitHub Pages, so the app checks who signed in. `ALLOWED_EMAILS` (a GitHub Actions variable, never committed) is turned into SHA-256 codes at build time; any other Google account is signed out with "This budget is private". The Google OAuth app also stays in Testing mode with only our two accounts as test users, so Google itself refuses anyone else. Rejected: Cloudflare Pages + Access to block the whole site, because it means moving hosting and the data is already protected.

## Staying connected (added 2026-12-14)

Phones close the app in the background, which clears the in-memory token, and the token only lasts about an hour, so we kept showing "Not connected" and Reconnect often needed two taps (the first tap only discovered the problem, or opened Google's window too late and was blocked). Now:

- Google's sign-in script loads when the app opens, so a tap can open its window right away.
- Reconnect / Retry always reconnects first when a token is missing or runs out within 5 minutes.
- The first tap anywhere in the app quietly reconnects when needed. If that fails, quiet tries stop until the Reconnect button works, so taps don't keep opening windows.
- Only one Google window opens at a time; overlapping requests share it.

Rejected: keeping the token in sessionStorage — it breaks the memory-only rule, and phones clear it anyway when they close the app.
