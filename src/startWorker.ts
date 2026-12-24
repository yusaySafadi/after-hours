import InlineWorker from './worker.ts?worker&inline'

// A worker started from a same-origin address takes its security policy from its own response headers, and GitHub Pages sends none (ADR 0007).
// A blob worker inherits the page's policy instead. The worker is built into the main script as one self-contained blob, so it imports nothing at runtime.
export function startWorker() {
  return new InlineWorker()
}
