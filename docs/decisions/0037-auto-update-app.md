# 0037 – The app updates itself

**Decision:** When a new version is published, the installed app picks it up on its own. There is no "Update available" banner any more.

**Details:**

- Home-screen apps usually resume instead of reloading, so the app looks for a new version every time it comes back on screen, and every 30 minutes while open.
- A new version installs and reloads right away, unless someone is typing or has a sheet or dialog open. Then it waits until the app goes to the background, so nothing in progress is lost.
- Saved data is not affected: edits are already stored on the device before a reload.

**Rejected alternative:** The plugin's built-in "auto update" mode — it reloads immediately, even in the middle of filling out a form.
