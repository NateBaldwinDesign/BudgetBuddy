# 0002. React Aria Components for UI

- Status: accepted
- Date: 2026-12-03

## Decision

Use React Aria Components (unstyled) wrapped in our own components with plain CSS per component.

## Why

Best-in-class accessibility, touch, and keyboard behavior; unstyled so our tokens and Chromagentic colors stay in charge; tree-shakeable.

## Options rejected

- Radix UI: not built on React Aria, weaker touch handling for some parts.
- React Aria starter kits / shadcn: require Tailwind, which conflicts with our CSS-per-component rule.
