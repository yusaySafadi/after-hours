# After Hours

![A 26-second walk through the demo: the Skyline landing page, a week opened in the Explorer, the heatmap and a conversation. Made-up data.](docs/demo.gif)

After Hours opens your own Grindr data export in your browser and lets you explore it as a weekly heatmap, a timeline and a list of conversations. The landing page also shows a skyline of the made-up demo data (not yet of your own export). Nothing is uploaded and nothing is saved.

**Live site: https://yusaysafadi.github.io/after-hours/**

This is an independent project and is not affiliated with Grindr.

## Try it

Open the live site and choose "Explore the demo". The demo export is generated from a fixed seed and contains no real data. To use your own export, choose "Open your export" for an extracted folder, or "Open a ZIP file" for the encrypted zip.

## Case study

The brief: read the most sensitive file a person owns without sending it anywhere. These are the numbers, measured on the code in this repository.

| What | Number | How it was measured |
| --- | --- | --- |
| JavaScript on first load | 130.3 kB gzipped, against a budget of 150 kB | `npm run build`, then `npm run check:worker`. The worker is inlined, so this one file is the whole budget ([ADR 0011](docs/adr/0011-zip-js-for-the-export-zip.md)). |
| Landing page first paint | 12 ms (40 ms first contentful paint) at 1440 px wide, 8 ms (36 ms) at 390 px | `node scripts/perf-landing.mjs 15 dist`, median of 15 runs in Chromium on a laptop, served locally |
| Unit tests | 304 in 18 files | `npm test` |
| End-to-end tests | 160 in 9 files, run against the built site | `npm run test:e2e` |
| Opening 9,000 made-up conversations | Longest main-thread task 255 ms before chunked drawing, none over 50 ms after | Recorded in [`docs/performance.md`](docs/performance.md): medians of 5 runs of `scripts/perf-large.mjs` on a laptop |

### How it works

- **Analysis runs in a worker.** Parsing and counting happen in a Web Worker that is inlined into the bundle and started from a blob, so it follows the page's strict policy ([ADR 0007](docs/adr/0007-github-pages-with-meta-csp.md)). The page receives counts and message times, types and sizes, never message text, except the masked text of one conversation you choose to reveal.
- **Message text stays in the worker.** The page sees the words of one conversation only when you reveal it, and they are masked first (a best-effort pattern match) ([ADR 0012](docs/adr/0012-message-text-stays-in-the-worker.md)).
- **Pure functions, tested without a browser.** The analysis lives in `src/core/` as plain functions. Unit tests use expected values worked out by hand, including time zone and daylight saving cases.
- **Long lists are drawn in chunks.** `src/progressive.ts` adds a few rows each animation frame, so a very large export does not freeze the page.
- **A strict build policy.** The Content-Security-Policy has no `'unsafe-inline'`. The app does not call other sites and does not use browser storage, and an end-to-end test fails on any request to another origin.

The decisions behind these are recorded in [`docs/adr/`](docs/adr/).

## The problem: your export is private and hard to read

A Grindr export is a set of JSON files that holds some of the most sensitive data a person has. Reading it by hand is slow. Uploading it to a hosted tool would hand that data to a third party.

After Hours solves both. You open your export in the browser, you explore it as a weekly heatmap, a monthly timeline and a list of conversations, and the file never leaves your device. It is built for curious people looking at their own history, not for sharing ([ADR 0005](docs/adr/0005-explorer-first-star-field-canvas.md)).

## Decisions

### Privacy by construction

- **No backend.** The site is static and the analysis runs in a web worker in your browser. An in-browser SQL engine or a desktop app would add download size or kill the demo link, for no gain at the size of a typical export ([ADR 0001](docs/adr/0001-browser-only-no-backend.md)).
- **Check it yourself.** The "Check it yourself" page walks you through your browser's network tab, so you can see that every request goes to this site. A test in CI fails on any request to another origin.
- **Allowlist at the import boundary.** The importer copies only the fields a feature needs. Everything else, such as IP addresses, device IDs and profile text, is dropped before analysis ([ADR 0003](docs/adr/0003-allowlist-what-enters-the-model.md)).
- **Message text stays in the worker.** Words are kept apart from the data model and reach the page only when you reveal one conversation. They are masked first ([ADR 0012](docs/adr/0012-message-text-stays-in-the-worker.md)).
- **Nothing is saved between visits.** Closing the tab removes the export. Saving would leave a second copy on a possibly shared device ([ADR 0004](docs/adr/0004-no-saving-between-visits.md)).
- **AGPL-3.0.** Anyone who hosts a changed copy must offer its source to the people using it, so a modified version can be inspected. The licence does not stop a host from collecting exports; only reading the source can tell you ([ADR 0006](docs/adr/0006-agpl-licence.md)).

### Hosting and security policy

- **GitHub Pages, with the policy in the page.** Pages cannot send response headers, so the Content-Security-Policy is a `<meta>` tag. The cost is that another site can embed After Hours in a frame ([ADR 0007](docs/adr/0007-github-pages-with-meta-csp.md)).

### Scope and look

- **No metrics about the other person.** Reply rate, response time and ghosting are not calculated, and not approximated ([ADR 0002](docs/adr/0002-no-metrics-about-the-other-person.md)).
- **A conventional Explorer first.** The star-field view was deferred until a prototype shows it beats a plain list. The first release ships a heatmap, a timeline, a sortable list and a conversation view ([ADR 0009](docs/adr/0009-star-field-deferred.md)).
- **A "Night sky" look.** Chosen from three prototypes on the same screens. Glow marks only what the current screen is about ([ADR 0008](docs/adr/0008-night-sky-look.md)).

### Measured choices

- **zip.js for the encrypted zip.** It was the only candidate that decrypts WinZip AES in the browser. We measured it on a made-up 25 MB export and it read only the chat entry, not the media. The initial JavaScript budget is 150 kB gzipped ([ADR 0011](docs/adr/0011-zip-js-for-the-export-zip.md)).
- **No UI kit.** We measured the size of React Aria Components, Base UI and Radix primitives and ran each under the build CSP in Chromium. Several inject `<style>` tags that the CSP blocks. The ADR records a four-part gate for adding one later ([ADR 0010](docs/adr/0010-no-ui-kit-for-now.md)).

## What the export cannot tell you

The app says this on screen, under "What this export can't tell you". The limits come from the export itself.

- **It holds only messages you sent.** Messages from other people are not in it. So there is no reply rate, no response time, no "who started it" and no ghosting ([ADR 0002](docs/adr/0002-no-metrics-about-the-other-person.md)).
- **Conversations are anonymous.** A conversation has no name and no link to the other person. It cannot say who anyone was, or whether two conversations were with the same person.
- **Each report covers its own span of time.** Dates outside a report's coverage are unknown, not quiet. The app hatches those periods instead of showing zero.
- **A conversation may start before the export does.** A "first message" is the earliest one in the chat report. It may have been a reply, and the app flags it when it falls on the first day the chat report reaches, in the viewing time zone. Other reports, such as locations, can reach back further.
- **Masking is best effort.** Revealed text hides numbers, emails, links and handles with a pattern match. A phone number written out in words is not caught ([ADR 0012](docs/adr/0012-message-text-stays-in-the-worker.md)).

## How this was built

This is a solo hobby project, built with Claude Code (an AI coding agent) and reviewed by the owner.

- **One ticket, one pull request.** Each ticket is built by an agent in its own git worktree and lands as a single PR.
- **Review on every PR.** Copilot reviews each PR and so does the owner, and larger changes also get an agent code review. Each valid finding is fixed with a failing test first. CI runs type checks, unit tests and Playwright against the built site.
- **PR previews.** A PR from a branch in this repository is deployed to a preview URL on GitHub Pages, so changes can be tried before they merge. PRs from forks do not get one.
- **Decisions are recorded.** Choices that were hard to reverse got an ADR in [`docs/adr/`](docs/adr/). The vocabulary lives in [`GLOSSARY.md`](GLOSSARY.md).
- **Logic is testable without a browser.** Analysis is a pure function that runs in the worker. Unit tests use hand-computed expected values.
- **Choices were measured.** The bundle budget (ADR 0011) and the library audit with CSP tests (ADR 0010) are examples. Drawing long lists a chunk per frame removed every main-thread task over 50 ms on a made-up export of 9,000 conversations ([`docs/performance.md`](docs/performance.md)).

## Roadmap

0.1 is out: the first public release, tagged v0.1.0 on 25 December 2026.

**Done in 0.1**
- Try the site with made-up data
- Check for yourself that nothing leaves the browser
- Open your own extracted export folder
- Choose the time zone the times are shown in
- See what your export covers and what it cannot tell you
- See your week as a heatmap
- See your months as a timeline
- Browse and sort your conversations
- Open the encrypted export zip with its password
- Go from a busy hour straight to its conversations
- Open a conversation
- Zoom the timeline to weeks and days
- A short intro before the Explorer
- Reveal a conversation's text, masked by default
- See each conversation's first message
- Open very large exports without stalls
- See how every number is counted
- See the made-up demo as a skyline on the landing page (#36, demo data only for now)
- Read one plain sentence above each view (#34)
- Use the Explorer on a phone (#35)
- A calmer, clearer design
- A calmer conversation list and detail (#39)
- Formulas behind the key numbers, and a Methods page (#38)
- A guide to getting your Grindr export (#40)
- A security pass: the worker follows the page policy, contact details stay masked, size limits on zips and folders (#33)
- Locked-down GitHub Actions workflows (#25) and a preview for each pull request (#11)

- The release pass: a skip link, a title for each screen, keyboard and touch fixes, and a keyboard check of every view (#41)
- The limits text: the chosen time zone and deleted messages (#43)

**Now**
- A screen reader run by hand and a check on a real phone, fixes going into 0.1.1

**Next**
- Move around the Explorer like an app
- See how you share albums, photos and your location
- See the places you used the app, as words

## Develop

```
npm install
npm run dev        # development server
npm test           # Vitest (core logic, no DOM)
npm run test:e2e   # builds, then runs Playwright against the built site
```

Real exports must never be committed. `.gitignore` and the pre-commit hook in `scripts/hooks/` (enabled by `npm install`) reject zips, `*_report.json` and large JSON files.

## Licence

AGPL-3.0, see [LICENSE](LICENSE).
