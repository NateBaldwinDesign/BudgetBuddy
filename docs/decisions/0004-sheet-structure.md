# 0004. Google Sheet structure

- Status: accepted
- Date: 2026-12-03

## Decision

The app creates a new spreadsheet with one tab per kind of data (Bills, Debts, Income, Pay Periods, Scheduled Bills, Income Received, Purchases, Spending Limits, Categories, Savings Goals, Savings Activity, Money Locations, Settings, About) plus a read-only, app-written "This Pay Period" tab. Rows are found by an ID column. Generated rows cover a rolling ~6 months. Old pay-period tabs are imported once.

## Why

Structured tabs are reliable to sync and still readable; the summary tab keeps the familiar per-paycheck view.

## Options rejected

- One tab per pay period (current format): hard to sync, duplicates recurring data.
- Hidden JSON in one cell: unreadable for the household.

## Update (Phase 0.6)

Each paycheck's amount is stored as a row in **Income Received** (source "Paycheck"), not as a
"Paycheck Amount" column on **Pay Periods**. All money coming in then works the same way
(expected vs. actual, edit one paycheck), and Pay Periods only holds dates and the leftover choice.
