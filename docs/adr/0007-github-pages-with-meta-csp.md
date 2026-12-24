# Hosted on GitHub Pages, with the security policy in the page

The site is served from GitHub Pages because it is free, needs no extra account and fits a static site. GitHub Pages cannot send custom response headers, so the Content-Security-Policy is delivered as a `<meta>` tag instead.

## Consequences

A meta-tag policy cannot use `frame-ancestors`, `report-uri` or `sandbox`, so another site can embed After Hours in a frame. Moving to a host that sends real headers (for example Cloudflare Pages) would fix this without code changes.

## Amendment: the policy did not reach the worker

A meta-tag policy governs the page. A dedicated worker started from a same-origin address (the way the app first started its worker) takes its policy from its own response headers, and GitHub Pages sends none, so the worker ran with no policy at all. A review reproduced it in Chromium: a `fetch` from the page to another site was blocked, and the same `fetch` from the worker went through. Until this change the Check page said the browser enforced the policy everywhere, which was not true for the worker, the one place that holds the export and the message text.

The worker is now started from a `blob:` address (`src/startWorker.ts`). A worker made from a blob inherits the policy of the page that created it. The blob holds one line that imports the built worker script, so the worker's global is created under the page's policy and every rule applies to it, including `connect-src 'self'`. The policy gained one rule: `worker-src 'self' blob:`. `blob:` alone is not enough: the import inside the blob is checked against `worker-src`, and Chromium refuses it unless `'self'` is listed too. Nothing else was loosened. The cost of `'self'` is that page code could start a worker from this site's own address, which would again run without a policy. Only our own bundle can do that (`script-src 'self'` blocks anything injected), and the only worker the bundle starts is the blob one.

How this is checked:

- `e2e/worker-policy.spec.ts` evaluates a `fetch` to another origin from inside the running worker, using Playwright's own access to workers, so the app has no test-only code. It asserts the request is refused, that the worker reports a `connect-src` violation, and that the other origin's server was never reached. It fails on the commit before this change and passes after. It also passes in Playwright's Firefox and WebKit builds, which we ran once by hand; CI runs Chromium only. Real Safari and real Firefox releases were not tested.
- `scripts/check-worker-bundle.mjs` runs after the build in `npm run test:e2e` and fails if the built worker contains `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts` or `sendBeacon`. zip.js's unused `new Worker` code is not on that list and is switched off by `useWebWorkers: false` (ADR 0011).

The development server uses the same `worker-src` rule. A browser that cannot start module workers from a blob would show "The import could not start in this browser."
