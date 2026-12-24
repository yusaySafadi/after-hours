# After Hours

After Hours opens your own Grindr data export in your browser and lets you explore it. Nothing is uploaded and nothing is saved: the site is static, carries a strict Content-Security-Policy, and an automated test fails on any request to another origin.

Live site: https://yusaysafadi.github.io/after-hours/

This is an independent project and is not affiliated with Grindr.

## Try it

Open the live site and choose "Explore the demo". The demo export is generated from a fixed seed and contains no real data.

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
- **Choices were measured.** The bundle budget (ADR 0011) and the library audit with CSP tests (ADR 0010) are examples. Large exports were timed on a real three-year export, keeping only timing medians: drawing long lists a chunk per frame took a time-zone change from 9.2 s to 0.25 s, and no main-thread task now runs over 50 ms.

## Roadmap

Working towards the first release, 0.1.

**Done**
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
- See the demo as a skyline on the landing page

**Now**
- A calmer, clearer design

**Next**
- Use the Explorer on a phone
- See the formula behind key numbers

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
