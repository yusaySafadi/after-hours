import workerUrl from './worker.ts?worker&url'

// A worker started from a same-origin address gets its security policy from its own response headers, and GitHub Pages sends none (ADR 0007).
// A blob worker inherits the page's policy instead, so the worker is a one-line blob that loads the built worker as a module.
export function startWorker() {
  const entry = new URL(workerUrl, location.href).href
  const blob = new Blob([`import ${JSON.stringify(entry)}`], { type: 'text/javascript' })
  const address = URL.createObjectURL(blob)
  return new Worker(address, { type: 'module' })
}
