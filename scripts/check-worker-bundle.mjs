import { readdirSync, readFileSync } from 'node:fs'

// The worker holds the export and the message text, so nothing in its code may be able to send anything out (ADR 0007).
// The worker is built into the main script as text (src/startWorker.ts), so this scans that script and allows only what is known to sit outside the worker.
const BANNED = ['fetch(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'sendBeacon']
// Vite's own module preload helper, in the main page and not in the worker, calls fetch( once.
const ALLOWED = { 'fetch(': 1 }

const names = readdirSync('dist/assets')
if (names.some((name) => /^worker-.*\.js$/.test(name))) {
  console.error('A separate worker file was built. The worker must be inlined so it can start from a blob (ADR 0007).')
  process.exit(1)
}

const files = names.filter((name) => /^index-.*\.js$/.test(name))
if (files.length !== 1) {
  console.error(`Expected one built script in dist/assets, found ${files.length}. Run npm run build first.`)
  process.exit(1)
}

const code = readFileSync(`dist/assets/${files[0]}`, 'utf8')
const found = BANNED.filter((word) => code.split(word).length - 1 !== (ALLOWED[word] ?? 0))
if (found.length > 0) {
  console.error(`${files[0]} has network access it should not have, or the allowed count changed: ${found.join(', ')}`)
  process.exit(1)
}
console.log(`${files[0]} has no unexpected network access (${BANNED.length} patterns checked).`)
