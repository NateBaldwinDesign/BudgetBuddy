# 0006. Two people editing: merge by field

- Status: accepted
- Date: 2026-12-03

## Decision

Each change records the fields before and after. When syncing, if the remote row changed different fields, merge them automatically. If both people changed the same field differently, keep both and ask in a "Needs your choice" list. Deletes are soft. Generated rows use predictable IDs.

## Why

Never silently overwrites, and rarely bothers the user.

## Options rejected

- Last write wins: silently loses changes.
- Ask on every difference: too many interruptions.
