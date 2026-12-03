---
name: new-component
description: How to create or enhance a Budget Buddy component, pattern, or view — files, CSS, tests, stories, accessibility. Use after component-reuse reaches step b, c, e, or f.
---

# New component

## When to use

Creating a component (steps e/f) or enhancing one (b/c).

## Steps

1. Pick the folder by classification: `src/components`, `src/patterns`, `src/views`, or `src/pages`.
2. Create the folder with:
   - `Name.tsx` — named export, typed props, no default export
   - `Name.css` — imported by `Name.tsx`; classes `kebab-case` with the component prefix
   - `Name.test.tsx` — written **first**; behavior and accessible names, not CSS
   - `Name.stories.tsx` — a story for every variant, size, and state (default, disabled, loading, error, empty)
   - `index.ts` — `export * from './Name';`
3. CSS: use only tokens (`var(--space-16)`, `var(--color-…)` via semantic names in `src/primitives`). Layout with container queries (`container-type: inline-size`), not viewport media queries. Respect `prefers-reduced-motion`. Use `:focus-visible` rings.
4. Tap targets ≥ 44×44px (`min-block-size: var(--tap-target)`). No hover-only features.
5. Accessible name on every control; inputs have visible labels; status uses text or an icon, not color alone.
6. Run `npm run verify`, then check the story in light/dark/high contrast with the a11y panel clean.

## Example

```tsx
// src/components/Badge/Badge.tsx
import './Badge.css';

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'danger' | 'success';

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
```
