---
name: design-tokens
description: Budget Buddy's design primitives — colors (via Chromagentic), type, spacing, radius, shadow, motion, and light/dark/contrast modes. Use for any visual work.
---

# Design tokens

## When to use

Any styling. Components MUST use these variables, never raw values.

## Where they live

- `src/primitives/colors.css` — **generated** by Chromagentic (`npm run colors`). Never edit by hand; edit `chromagentic.theme.json` and regenerate.
- `src/primitives/theme.css` — semantic color names mapped onto generated colors (`--color-text: var(--color-gray-1700)`), plus forced-colors support.
- `src/primitives/typography.css` — fonts and the fluid type scale.
- `src/primitives/spacing.css` — spacing, radius, shadow, motion, tap target, layout widths.
- `src/primitives/index.css` — imports all of the above plus base element styles.

## Modes

The `<html>` element carries `data-theme="light|dark"` (or none = follow system) and `data-contrast="more|less"` (or none = regular). Chromagentic's CSS reacts to both. Low contrast is a personal choice, never the default.

## Rules

- Spacing scale: `--space-4, -8, -12, -16, -24, -32, -48, -64`. Use **32+ between major regions**.
- Type: `--font-heading` (Fraunces), `--font-body` (Inter). Money uses `.money` / `font-variant-numeric: tabular-nums`. Sizes `--text-sm … --text-3xl` grow with screen size via `clamp()`.
- Colors: use **semantic** names from `theme.css` (`--color-text`, `--color-text-muted`, `--color-surface`, `--color-border`, `--color-accent-fill`, `--color-on-accent`, `--color-secondary-…`, `--color-info-text`, `--color-warning-subtle`, …). Add a new semantic name only if none fits; if a new color is needed, add a need to `chromagentic.theme.json` and regenerate.
- Status (info 75%, warning 90%, danger 98%+, success) always pairs color with an icon or text.
- Check new foreground/background pairs with `npx chromagentic check-pairs`.

## Example

```css
.limit-card {
  padding: var(--space-24);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text);
}
```

## Adding a color pair

When a component puts a new foreground on a new background, add the pair (generated names) to `src/primitives/colorPairs.json`. `tokens.test.ts` runs `check-pairs` on it for every regular and high-contrast scheme. Low-contrast schemes are an opt-in personal choice and may go below WCAG on purpose.
