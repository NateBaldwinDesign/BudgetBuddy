# Budget Buddy

Our household budget, one paycheck at a time. A phone-first web app (PWA) that keeps our data in Google Sheets.

## Commands

| Command             | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `npm run dev`       | Start the app locally                                                    |
| `npm run verify`    | Type check, lint, format check, and unit tests (run before every commit) |
| `npm run test:e2e`  | Browser (Playwright) tests                                               |
| `npm run storybook` | Component catalog                                                        |
| `npm run colors`    | Regenerate theme colors with Chromagentic                                |

Agents and contributors: read [`AGENTS.md`](AGENTS.md) first.

## First-time setup

The app needs a free Google Cloud project to sign in and save to Sheets. Follow [`docs/setup-google.md`](docs/setup-google.md).
