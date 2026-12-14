# 0049 - Place new sheet records after real data

- Status: accepted
- Date: 2026-12-14

## Decision

New records go immediately after the last row with meaningful values, ignoring rows
that contain only empty cells or unchecked checkboxes. Keep the header row, internal
gaps, existing records, and hand-entered text, including rows without IDs.

The Google client reads the current values, then inserts rows and writes explicit
string, number, and boolean values in one atomic spreadsheet batch. Strings remain
literal text, never formulas. Inserting space prevents another device's concurrent
addition from being overwritten.

## Why

Checkboxes can populate otherwise empty rows with `FALSE` through row 1000.
Google's automatic append table detection treats those rows as occupied, so the
first real record ends up at row 1001 and the sheet looks empty.

This changes future writes only. Existing blank gaps are not removed automatically.
After making a backup and closing the app on all devices, the household can delete
verified empty rows between the header and the first real record in each affected
data tab. IDs and headers must stay unchanged.

## Rejected alternative

Writing directly to the calculated next row without inserting space could overwrite
another device's newly added record. Restricting Google's append search range still
relies on its automatic table detection.
