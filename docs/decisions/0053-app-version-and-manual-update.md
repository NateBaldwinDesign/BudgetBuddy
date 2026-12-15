# 0053. Show the app version and let people update by hand

- Status: accepted
- Date: 2026-12-15

## Decision

The bottom of the More page shows the app version and two buttons:

- **Version** is the date of the published change plus a short code, like "Dec 15, 2026 · c178785". It's stamped in when the app is built.
- **Check for updates** looks for a new version right away. If it finds one, the automatic updater from 0037 installs it and reloads the app.
- **Get a fresh copy** is always there. It removes the app's stored files and reloads, so the browser downloads the latest version. Budget data in IndexedDB is not touched.

## Why

A phone stayed on an old version in both Chrome and the home-screen app. The site moved from `natebaldwindesign.github.io` to `natebaldw.in`, and the old address now forwards to the new one. Browsers won't accept an update file that comes through a forward, so a copy saved at the old address can never update itself. A version label makes this easy to spot. "Get a fresh copy" gives a way out of this and any future stuck update.

## Options rejected

- A version number bumped by hand: easy to forget, and it wouldn't tell us which change is running.
