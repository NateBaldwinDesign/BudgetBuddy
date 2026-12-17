---
name: data-schema
description: How Budget Buddy defines, validates, versions, and migrates data, and how schemas map to Google Sheet tabs. Use for any change to stored data or sheet columns.
---

# Data schema

## When to use

Adding or changing an entity, a field, a sheet tab, or a sheet column.

## Rules

- Allowance funding changes store one complete typed JSON proposal per grouped
  action. Purchase coverage is optional/null for legacy rows. Migration must
  not infer moves or change financial history; dependent coverage and parent
  references are validated after complete pulls.

- One Zod schema per entity in `src/data/schemas/`, e.g. `BillSchema`. Types come from `z.infer`.
- Every entity row has: `id` (string), `updatedAt` (ISO timestamp), `updatedBy` (email), `deleted` (boolean).
- Money fields are integer cents (`…Cents`) in code; the sheet mapper converts to dollars.
- Dates are `PlainDate` strings (`YYYY-MM-DD`) using the shared `PlainDateSchema`.
- Each entity has a **sheet mapping** (`src/data/sync/sheetTabs.ts`): tab name, columns (plain-English header ↔ field), and converters. The sync engine reads columns by header (so hand-reordered columns still work) and finds rows by `ID`, never by row number. New tabs start with `ID` and end with `Updated`, `Updated By`, `Deleted`.
- `SCHEMA_VERSION` lives in `src/data/schemas/version.ts`. Any shape change MUST:
  1. bump `SCHEMA_VERSION`,
  2. add a migration `migrations[n]` that converts version n−1 data to n,
  3. add a test that old sample data migrates correctly,
  4. add new sheet columns **at the end** of the tab so hand-made formulas don't shift,
  5. record the change in `docs/decisions/` if it's meaningful.
- A new tab for an existing spreadsheet sets `createIfMissing: true` so the sync engine adds it (with headers) on the next sync.
- When a field is renamed, keep reading the old sheet column with a `legacy: true` column (read when the new column is empty, never written). Readable names for IDs use read-only `computed` helper columns, which are ignored when reading.
- Reading data (from IndexedDB or the sheet) MUST validate with `safeParse`. Invalid sheet rows go to the "Sheet needs attention" list; they never crash the app.
- Never store account/card numbers, logins, or SSNs.

## Example

```ts
export const CategorySchema = EntityBaseSchema.extend({
  name: z.string().trim().min(1),
  archived: z.boolean().default(false),
});
export type Category = z.infer<typeof CategorySchema>;
```
