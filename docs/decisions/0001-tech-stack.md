# 0001. Tech stack

- Status: accepted
- Date: 2026-12-03

## Decision

Vite + React 19 + TypeScript 6 (strict), ESLint 9 + typescript-eslint + jsx-a11y, Prettier, Vitest + React Testing Library, Playwright, Storybook. TypeScript is pinned to ~6.0 and ESLint to 9.

## Why

Required by the project brief. typescript-eslint supports TypeScript below 6.1, and jsx-a11y supports ESLint up to 9, so newer versions would break linting.

## Options rejected

- TypeScript 7 + oxlint (Vite template default): no accessibility lint rules, and typescript-eslint doesn't support it yet.
