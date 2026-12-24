# Working on After Hours

Notes for anyone (people or coding agents) changing this repo. The README explains what the app is; this file explains how we work on it.

## Before you change anything

- Read the ADRs in `docs/adr/` that touch your change. The ones that bite most often: 0003 and 0012 (what enters the model, and the one exception for message text), 0007 (the meta CSP), 0008 (the Night sky look and its never-do list), 0010 (native HTML first, the gate for any UI library), 0011 (the 150 kB gzipped JS budget, main plus worker).
- Use the terms in `GLOSSARY.md`. Do not invent a second name for something that has one.
- `docs/discovery.md` and `docs/research/` are git-ignored and private. Never commit, quote or link them.

## Architecture rules

- Nothing leaves the browser and nothing is saved between visits. No network calls, no storage, no analytics.
- Parsing and analysis run in the worker (`src/worker.ts`) through pure functions in `src/core/`. Components stay thin: they render what the core computed.
- Only allowlisted fields enter the model. Message text stays in the worker and reaches the page only for the conversation the person reveals, masked.
- The build CSP has no `'unsafe-inline'`. No `<style>` injection and no inline style strings; React `style` props are fine, classes are better. Dev gets a looser policy in `vite.config.ts`.
- No new dependency without measuring its gzipped size and testing it under the build CSP.
- Each rule that the page explains in words (night hours, duplicates, week start and so on) comes from one constant in `src/core/`, and `src/core/methods.ts` and `src/core/copy.ts` reuse it. Never write a second copy of a rule.

## Tests

- `npm run typecheck`, `npm test` (Vitest, the core seam) and `npm run test:e2e` (Playwright against the built site).
- Expected values in tests are worked out by hand, not computed by the code under test. Include a time zone and a daylight saving case when times are involved.
- Fixtures are made up. Never put real export data, real counts or screenshots of real data anywhere in the repo.
- Playwright specs import `test` from `e2e/fixtures.ts`, which skips the intro. A test that needs to see the intro uses the plain Playwright `test` instead.
- Fix a bug by writing the failing test first.

### Running Playwright in a git worktree

`vite preview` serves one preview per project folder, so parallel worktrees need their own port. Put a temporary config inside the worktree (a config in `/tmp` cannot resolve `@playwright/test`) and delete it afterwards:

```ts
import base from './playwright.config'
export default {
  ...base,
  testDir: './e2e',
  use: { ...base.use, baseURL: 'http://localhost:4470/after-hours/' },
  webServer: { ...base.webServer, command: 'npm run build && npx vite preview --port 4470 --strictPort', url: 'http://localhost:4470/after-hours/', reuseExistingServer: false, cwd: '.' },
}
```

## Changes and pull requests

- One ticket per branch, in its own git worktree, landing as one squash-merged PR. A PR from a branch in this repository gets a preview at `/after-hours/pr-preview/pr-N/`; PRs from forks do not.
- When a PR is stacked on another, retarget it to `main` before deleting the base branch, or GitHub closes it.
- Roadmap updates in the README happen when a PR lands.

## Writing

- Plain English. Headlines of 6 to 8 words with no full stop, key message first, one idea per sentence, no adjective without a number or a fact.
- No em dashes anywhere: code, comments, copy, commits or PR text. Use commas, colons or parentheses.
- Comments explain a non-obvious why, never what the code does.
- Every control is reachable by keyboard with visible focus, and motion respects `prefers-reduced-motion`.
