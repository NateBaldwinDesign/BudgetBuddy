---
name: component-reuse
description: The required order for reusing components in Budget Buddy before building anything new. Use for any UX or visual work that needs UI pieces.
---

# Component reuse

## When to use

Before adding or changing any UI. Every plan MUST say which step (a–g) was chosen for each component and why.

## Steps (use the first that fits)

a. **Project component that fits exactly.** Search `src/components`, `src/patterns`, `src/views`.
b. **Enhance a project component** with a new prop or variant (keep old behavior; add a story for the new option).
c. **Split a project component** so one part can be reused (e.g. pull `GoalProgress` out of `DebtCard`).
d. **React Aria Components** piece that fits exactly (`Button`, `Checkbox`, `Dialog`, `Meter`, `TagGroup`, `DatePicker`, `RadioGroup`, `DropZone`, …). See https://react-spectrum.adobe.com/react-aria/components.html
e. **Wrap a React Aria piece** in a project component that adds our tokens/CSS (most base components are this).
f. **New component** built from tokens and existing parts (follow `new-component`).
g. **Anything else** (new library, custom gesture code): ask the user.

## Rules

- Prefer built-in browser and React Aria behavior over custom code (focus, keyboard, press, dialogs).
- Never copy-paste a component to tweak it; enhance (b) or split (c) instead.
- List pages use `ListFinder` (search + filters + "Showing X of Y"); bill-like lists use `ScheduledItemFinder`. Matching logic lives in `src/functions/` (`matchesSearch`, `filter*`).
- Shared logic goes in `src/functions/` (pure) or a hook, not inside a component.

## Example

> Need: a round "mark paid" control on bill rows.
> a: none · b: none · c: none · d: React Aria `Checkbox` fits the behavior but not the look → **e**: `PaidToggle` wraps `Checkbox` with our CSS.
