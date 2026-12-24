# Hosted on GitHub Pages, with the security policy in the page

The site is served from GitHub Pages because it is free, needs no extra account and fits a static site. GitHub Pages cannot send custom response headers, so the Content-Security-Policy is delivered as a `<meta>` tag instead.

## Consequences

A meta-tag policy cannot use `frame-ancestors`, `report-uri` or `sandbox`, so another site can embed After Hours in a frame. Moving to a host that sends real headers (for example Cloudflare Pages) would fix this without code changes.

## Amendment: the policy did not reach the worker

A meta-tag policy governs the page. A dedicated worker started from a same-origin address (the way the app first started its worker) takes its policy from its own response headers, and GitHub Pages sends none, so the worker ran with no policy at all. A review reproduced it in Chromium: a `fetch` from the page to another site was blocked, and the same `fetch` from the worker went through. Until this change the Check page said the browser enforced the policy everywhere, which was not true for the worker, the one place that holds the export and the message text.

The worker is now started from a `blob:` address (`src/startWorker.ts`). A worker made from a blob inherits the policy of the page that created it, so every rule applies to it, including `connect-src 'self'`. The worker is built into the main script as text (Vite's `?worker&inline`) and the blob holds that whole script, so it imports nothing when it runs. The policy gained one rule: `worker-src blob:`, and nothing else was loosened. We first tried a blob that imported the built worker file and needed `worker-src 'self' blob:`, because Chromium checks that import against `worker-src`. We rejected it: with `'self'` listed, a compromised dependency in the main script could start any same-origin script (even the main script, through `import.meta.url`) as a worker, which runs with no policy and could send requests. With `blob:` alone, only code the page itself carries can become a worker.

How this is checked:

- `e2e/worker-policy.spec.ts` evaluates a `fetch` to another origin from inside the running worker, using Playwright's own access to workers, so the app has no test-only code. It asserts the request is refused, that the worker reports a `connect-src` violation, and that the other origin's server was never reached. It fails on the commit before this change and passes after. A second test in the same file starts the page's own script as a worker from the page and asserts that the browser refuses it with a `worker-src` violation. It fails if `'self'` is ever added back. Both also pass in Playwright's Firefox and WebKit builds, which we ran once by hand; CI runs Chromium only. Real Safari and real Firefox releases were not tested.
- `scripts/check-worker-bundle.mjs` runs after the build in `npm run test:e2e`. Because the worker is inside the main script, it counts `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts` and `sendBeacon` there and fails on any beyond the one `fetch(` in Vite's own module preload helper, which is page code. It also fails if a separate worker file appears. zip.js's unused `new Worker` code is not on that list and is switched off by `useWebWorkers: false` (ADR 0011).

The development server uses `worker-src blob: 'self'`, because its blob worker imports the worker from the dev server. The build does not. A browser that cannot start module workers from a blob would show "The import could not start in this browser."
