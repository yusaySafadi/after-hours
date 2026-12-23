# Hosted on GitHub Pages, with the security policy in the page

The site is served from GitHub Pages because it is free, needs no extra account and fits a static site. GitHub Pages cannot send custom response headers, so the Content-Security-Policy is delivered as a `<meta>` tag instead.

## Consequences

A meta-tag policy cannot use `frame-ancestors`, `report-uri` or `sandbox`, so another site can embed After Hours in a frame. Moving to a host that sends real headers (for example Cloudflare Pages) would fix this without code changes.
