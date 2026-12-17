# Budget Buddy — Agent Rules

> Every agent reads this file on every prompt. It is the **single source of truth** for project rules.
> Detailed how-to guidance lives in skills (`.github/skills/`). Past decisions live in `docs/decisions/`.

## What we're building

A phone-first, installable web app (PWA) for a two-person household (Nate and his wife) to budget **by pay period**.
Google Sheets is the **source of truth**; the app is a faster, friendlier layer on top that works offline.

Goals:

1. **Automate the predictable.** Bills, debts, and income are entered once with a schedule; future pay periods fill in automatically.
2. **Budget by pay period.** Each paycheck is a budget window: money in, bills due, spending limits, what's left.
3. **Balance the paychecks.** Suggest (never auto-apply) a fair spread of bills across paychecks, never paying late.
4. **Track paying bills.** Mark paid (auto-pay does it automatically), record actual amounts, move one bill.
5. **Know where we stand.** A calm dashboard: on track, watch, or danger zone.

Users are not technical. Use plain English in the UI and in replies.

**Out of scope (v1):** bank connections (reading a downloaded bank activity file, without saving it, is allowed — see decision 0045), investments, taxes, more than two users, receipt scanning, push notifications (the daily bill reminder email from Apps Script is allowed — see decision 0033).

Brand words: friendly, calm, approachable, reliable, professional, secure, unassuming, non-presumptuous.

## Hard rules (MUST / MUST NOT)

- MUST NOT store account numbers, card numbers, logins, passwords, SSNs, or driver's license numbers. Don't add fields that invite them.
- MUST NOT put secrets in code or commits. Google client ID / API key are public identifiers, but come from `.env` (never committed) and GitHub Actions variables.
- Access tokens MUST stay **in memory only** (never localStorage, IndexedDB, or cookies).
- MUST NOT silently overwrite remote data. Different fields → merge; same field → ask the user.
- MUST NOT apply bill-balancing suggestions automatically. MUST NOT suggest paying anything after its due date + grace period.
- Money is **integer cents** in code. Dates are **plain calendar dates** (`YYYY-MM-DD` strings), no times or time zones. See `money-and-dates` skill.
- Mini-budget targets are not funding. Use dated reserve sources: later money MUST NOT reimburse an earlier paycheck or an already-recorded external-funded purchase. Linked savings share one plan; unlinking MUST NOT restore spent savings. See decision 0055.
- MUST NOT hard-code colors, sizes, spacing, or fonts in components. Use tokens (`design-tokens` skill). Colors come only from Chromagentic.
- MUST NOT add a dependency without asking the user first (what / why / downsides).
- MUST NOT build a new component before walking the reuse order (`component-reuse` skill).
- MUST NOT change a test just to make it pass. Fix the code. If architecture truly changed, explain the test change to the user.
- MUST meet WCAG 2.2 AA: 44×44px tap targets, visible focus, keyboard use, labels on inputs, respects `prefers-reduced-motion`, status never shown by color alone.

## Stack (see `docs/decisions/`)

Vite + React 19 + TypeScript 6 (strict) · React Aria Components (unstyled, accessible) · plain CSS per component (OKLCH, custom properties, `light-dark()`, `clamp()`, container queries) · Zustand (per-area stores with selectors) · Zod (schemas) · Dexie / IndexedDB (offline data + outbox) · date-fns · wouter (hash routes) · lucide-react (icons) · vite-plugin-pwa · Google Identity Services + Sheets/Drive/Picker REST via `fetch` · Vitest + React Testing Library · Playwright · Storybook (a11y add-on).

## Folder structure

```
src/primitives/   tokens (CSS + TS): colors, type, spacing, radius, shadow, motion
src/components/   small project components (one folder each)
src/patterns/     larger composites (forms, filterable lists)
src/views/        tabs, panels, sheets, overlays
src/pages/        routes
src/data/schemas/ Zod schemas + migrations
src/data/storage/ IndexedDB access (Dexie)
src/data/sync/    Google sign-in, Sheets client, sync engine
src/data/stores/  Zustand stores + data hooks
src/functions/    shared single-purpose functions
src/app/          app shell, routing, providers, PWA
tests/e2e/        Playwright tests
```

Each component lives in its own folder: `Button/Button.tsx`, `Button.css`, `Button.test.tsx`, `Button.stories.tsx`, `index.ts`.

## Workflow for every request

1. **Size it** (if unsure, pick the larger size):
   - **Small** (1–2 files, no new component, no data shape change): state the plan briefly, then do it.
   - **Medium** (3–5 files, or one new component, or an enhanced pattern): short plan, confirm with the user first.
   - **Large** (new feature/pattern/view/page, data shape change, new dependency, architectural): Plan mode with the planning framework below.
2. **Label it** and load the matching skills:
   - **Architectural** → `data-schema`, `saving-workflow`, `money-and-dates`, `naming`, `testing`
   - **UX** → `ux-review`, `component-reuse`
   - **Visual** → `design-tokens`, `new-component`, `chromagentic` (color), and outside design skills as advice
3. **Planning framework (Medium/Large):** understand (ask clarifying questions, with options and a recommended default) → look for reuse → look outward (Large only: 2–3 competitor examples) → choose a focused solution (list one rejected alternative) → ask before adding dependencies → write the plan with UX flow, technical details (reused / enhanced / new components with reuse step a–g), phases (tests first), Storybook stories, risks.
4. **Test first.** Given → expect tests before code. Tests stay focused on one feature. Playwright only when the score is 4+ (`testing` skill), and listed in the plan.
5. **Commit** after each completed phase that meets the Definition of Done. Conventional Commits (`feat(bills): add recurring bill form`). Never commit `.env` or tokens.
6. **Decision log:** record meaningful choices in `docs/decisions/NNNN-title.md`. Check it before proposing anything that would reverse a past decision.

## Reuse order (summary — full detail in `component-reuse`)

a. project component that fits → b. enhance a project component → c. split a project component → d. React Aria component that fits → e. wrap React Aria in a project component → f. new component from tokens and existing parts → g. ask the user. State the step in every plan.

## Classification

Primitives (tokens) · Components (small, input → output) · Patterns (composites with behavior) · Views (tabs, sheets, panels) · Pages (routes). Storybook folders mirror this: `Primitives/`, `Components/`, `Patterns/`, `Views/`.

## Data rules (summary — full detail in `data-schema` and `saving-workflow`)

- Every entity has a Zod schema matching its Google Sheet tab. `schemaVersion` + migrations for every shape change.
- Edits save to IndexedDB first, then queue an outbox entry (field values before → after). The sync engine pushes/pulls with Google Sheets.
- Components subscribe through selector hooks (`useBill(id)`), so editing one item re-renders only what uses it.
- `localStorage` only for small preferences (theme, contrast, spreadsheet ID, signed-in email).
- Every data view handles **loading, empty, error, and offline** states.
- Save status is always visible: Saved · Saving… · Waiting to sync · Save failed – Retry · Not connected – Reconnect · Needs your choice.

## Design rules (summary — full detail in `design-tokens`, `ux-review`)

- Mobile-first. Generous whitespace (32px+ between major regions). Order content by importance.
- Container queries for components; viewport breakpoints only in the app shell (tab bar ↔ sidebar).
- Fluid type scale that grows on larger screens. Fraunces headings, Inter body with tabular numbers for money.
- Light + dark, regular + high contrast (+ optional low contrast), all from Chromagentic.
- Explore at least 3 directions for new designs and ask the user before choosing.
- Outside design skills (`impeccable`, `ui-ux-pro-max`, `better-*`, `interface-review`) are **advice only**. Project rules win; Chromagentic wins for color; we don't use Tailwind or shadcn.

## Naming (summary — full detail in `naming`)

Components and their files `PascalCase` · functions/variables `camelCase` · hooks `useSomething` · constants `UPPER_SNAKE_CASE` · CSS classes `kebab-case` with a component prefix (`bill-row__amount`) · no abbreviations (`id`, `url`, `api` are fine) · test files next to source (`Button.test.tsx`).

## Definition of Done (every phase)

- [ ] Tests written first; they pass; all existing tests pass
- [ ] `npm run verify` passes (types, lint, format, unit tests)
- [ ] Stories for every new or enhanced component (all options and states); no a11y add-on violations
- [ ] Works at phone size, in light/dark/high contrast, and offline where relevant
- [ ] Rules, skills, and decision log updated if anything changed
- [ ] Committed with a Conventional Commit message
- [ ] Short plain-English summary to the user: what was done, what was tested, what to check

## Behavior

- Friendly, human tone. Avoid jargon. Ask clarifying questions with recommended defaults.
- Stay in scope; note good outside ideas as suggestions, don't build them.
- If a request conflicts with these rules, point out the conflict and ask before going ahead.
- For a "thorough analysis", run 3 sub-agents from different angles, then compare with your own analysis and recommend.
