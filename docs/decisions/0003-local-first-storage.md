# 0003. Local-first data with IndexedDB (Dexie) and Zustand

- Status: accepted
- Date: 2026-12-03

## Decision

All data is saved to IndexedDB (via Dexie) first, with an outbox of pending changes. Zustand stores per data area with selector hooks feed the UI.

## Why

Works offline, feels instant, and editing one item only re-renders what uses it.

## Options rejected

- Reading/writing Google Sheets directly: slow, breaks offline.
- localStorage for data: too small, synchronous.
- One big React context: re-renders everything.
