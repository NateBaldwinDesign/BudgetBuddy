---
name: saving-workflow
description: How Budget Buddy saves data automatically — local-first writes, the outbox, syncing with Google Sheets, merging, and conflicts. Use for any code that creates, edits, or deletes data.
---

# Saving workflow (automatic, local-first)

## When to use

Any feature that changes data, or any change to sync, sign-in, or the Sheets client.

## The flow

1. UI calls a store action (e.g. `useBillsStore.getState().saveBill(bill)`). Never write to Dexie or Sheets from components.
2. The action calls `saveEntity(table, next)`, which in one IndexedDB transaction:
   - writes the row (with `updatedAt`, `updatedBy`),
   - adds an **outbox** entry `{ table, id, before, after }` with only the changed fields.
3. The store updates immediately, so the screen shows the result. No reload.
4. The sync engine (`src/data/sync/syncEngine.ts`) runs on app open, every 60 s while visible, on focus, a few seconds after an edit, and when back online. It:
   - **pulls** all tabs, validates, and updates local rows that changed remotely (unless they have pending outbox entries),
   - **pushes** each outbox entry: re-reads the remote row by `ID`, compares to `before`:
     - remote unchanged → write ours
     - remote changed other fields → merge, write
     - remote changed the **same field** differently → create a **conflict** and keep both values; the user picks
   - rewrites the read-only "This Pay Period" tab.
5. Save status (`useSyncStatus`) is always visible: `saved`, `saving`, `offline`, `error`, `conflict`.

## Rules

- Monthly allowance moves use `previewAllowanceFundingMove` /
  `applyAllowanceFundingMove`: revalidate the snapshot, save a complete grouped
  command and outbox atomically, publish after commit. Different-row proposals
  can conflict; resolution is another forward-only validated command, never
  timestamp selection or deletion of consumed history.

- Financial mini-budget actions use `withMiniBudgetAccounting` to commit source/purchase,
  savings activity, goal balance, and outbox changes together. Publish stores after commit.
- Generated linked-savings withdrawals are deterministic and reconciled by delta, never
  appended on render or counted as new deposits. Reconcile only validated complete sources.
- Preserve link history, dated contribution cutoffs, and release source allocations.
  Unlinking does not restore spent money; a release does not rewrite its original paycheck.

- Deletes are soft (`deleted: true`).
- Generated rows use predictable IDs (`itemId_YYYY-MM-DD`) so two devices never create duplicates.
- Access tokens stay in memory. On 401, renew silently and retry once; otherwise status = `signIn` ("Not connected") with a "Reconnect" action. After a page reload there is no token, so sync waits for that one tap (browsers block Google's window without one); `reconnect()` skips the account chooser.
- Back off on 429/5xx (1 s, 2 s, 4 s … max 60 s).
- Tests use `FakeSheetsClient`, never the real Google API.

## Example

```ts
await saveEntity('occurrences', { ...occurrence, isPaid: true, actualAmountCents: 9812 });
// → IndexedDB updated, outbox: { before: { isPaid: false, actualAmountCents: null }, after: { isPaid: true, actualAmountCents: 9812 } }
```
