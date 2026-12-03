# 0007. Money in cents, plain dates

- Status: accepted
- Date: 2026-12-03

## Decision

Money is integer cents in code (dollars in the sheet). Dates are plain YYYY-MM-DD strings with no time or time zone.

## Why

Avoids rounding errors and off-by-one-day bugs across time zones.

## Options rejected

- Floating-point dollars.
- JavaScript Date objects in stored data.
