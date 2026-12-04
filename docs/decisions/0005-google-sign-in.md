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
