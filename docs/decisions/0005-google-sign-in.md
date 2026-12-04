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
