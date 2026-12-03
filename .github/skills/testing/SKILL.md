---
name: testing
description: How and when Budget Buddy writes unit, component, and Playwright tests (test-first). Use for every feature or fix.
---

# Testing

## When to use

Always — tests are written **before** the code they cover.

## Steps

1. Write given → expect cases first (tables with `it.each` work well for functions).
2. Run them and see them fail for the right reason.
3. Build until they pass. Don't break other tests. Never edit a test just to make it pass.
4. If unrelated tests break, stop and tell the user with a recommended fix.

## Tools

- **Vitest + React Testing Library** (`npm test`). jsdom; `fake-indexeddb` is loaded in `src/test/setup.ts`.
- Query by role and accessible name (`getByRole('button', { name: 'Mark Verizon paid' })`), not by class or test ID.
- Use `@testing-library/user-event` for interactions.
- Data/sync tests use `FakeSheetsClient`. Freeze "today" by passing it in (functions take `today` as a parameter) rather than mocking timers when possible.
- **Playwright** (`npm run test:e2e`, mobile Chrome) only for flows scoring **4+**:

| Question                                               | Points |
| ------------------------------------------------------ | ------ |
| Core user task?                                        | +2     |
| Spans 3+ screens or steps?                             | +2     |
| Saving, syncing, or offline?                           | +2     |
| Needs real browser features (install, touch, storage)? | +1     |
| Already well covered by component tests?               | −2     |

2–3 = optional (mention it), under 2 = none. List Playwright tests in the plan for approval. Mock Google with `page.route` and the fake Sheets server helpers in `tests/e2e/helpers`.

## Example

```ts
it.each([
  [7499, 10000, 'ok'],
  [7500, 10000, 'info'],
  [9000, 10000, 'warning'],
  [9800, 10000, 'danger'],
])('used %i of %i → %s', (used, limit, expected) => {
  expect(getLimitStatus(used, limit, DEFAULT_WARNING_LEVELS)).toBe(expected);
});
```
