# After Hours

After Hours opens your own Grindr data export in your browser and lets you explore it. Nothing is uploaded and nothing is saved: the site is static, carries a strict Content-Security-Policy, and an automated test fails on any request to another origin.

Live site: https://yusaysafadi.github.io/after-hours/

This is an independent project and is not affiliated with Grindr.

## Try it

Open the live site and choose "Try with made-up data". The demo export is generated from a fixed seed and contains no real data.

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

**Now**

**Next**

**Later**
- Reveal a conversation's text, masked by default
- See how every number is counted
- A short intro before the Explorer
- Use the Explorer on a phone
- Open very large exports without stalls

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

## How this was built

This project is built with Claude Code, with the owner reviewing the work. The decisions behind it are recorded in `docs/adr/`, the vocabulary in `GLOSSARY.md`. Analysis lives in a pure core function that runs in a web worker and is tested without a browser; Playwright checks the built site.
