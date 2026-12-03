---
name: naming
description: Naming rules for Budget Buddy files, components, functions, hooks, CSS classes, data fields, and Google Sheet columns. Use whenever you create or rename anything.
---

# Naming

## When to use

Any time you name a file, folder, component, function, hook, variable, constant, CSS class, schema field, or sheet column.

## Rules

| Thing                        | Convention                                                             | Example                                             |
| ---------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------- |
| Component + its files/folder | `PascalCase`                                                           | `BillRow/BillRow.tsx`, `BillRow.css`                |
| Functions, variables         | `camelCase`, verb first for functions                                  | `formatMoney`, `listScheduleDates`                  |
| Hooks                        | `use` + noun                                                           | `useBills`, `useOnlineStatus`                       |
| Constants                    | `UPPER_SNAKE_CASE`                                                     | `DEFAULT_WARNING_LEVELS`                            |
| Types / Zod schemas          | `PascalCase`; schema = type + `Schema`                                 | `Bill`, `BillSchema`                                |
| CSS classes                  | `kebab-case`, block = component name, `__` for parts, `--` for options | `.bill-row`, `.bill-row__amount`, `.bill-row--paid` |
| CSS custom properties        | `--` + group + name                                                    | `--space-32`, `--font-heading`, `--radius-md`       |
| Data fields (code)           | `camelCase`; money fields end in `Cents`                               | `plannedAmountCents`, `dueDate`                     |
| Sheet columns                | Plain English Title Case; money in dollars                             | `Planned Amount`, `Due Date`                        |
| Test files                   | next to source, `.test.ts(x)`                                          | `formatMoney.test.ts`                               |
| Stories                      | next to source, `.stories.tsx`, title by classification                | `Components/BillRow`                                |
| Decision records             | `docs/decisions/NNNN-short-title.md`                                   | `0006-conflict-handling.md`                         |

- No abbreviations (`amt`, `btn`, `tlr`, `cat`). Allowed: `id`, `url`, `api`, `apr`, `csv`.
- Booleans read as questions: `isPaid`, `hasAutoPay`, `isLocked`.
- Functions describe input → output: `findPeriodForDate(date, periods)`, `getLimitStatus(used, limit)`.
- One component per file; named exports only (no default exports, except Storybook meta).

## Example

```ts
// src/functions/getLimitStatus.ts
export function getLimitStatus(usedCents: number, limitCents: number): LimitStatus { … }
```
