import { readdirSync, readFileSync } from 'node:fs'

// The worker holds the export and the message text, so nothing in its bundle may be able to send anything out (ADR 0007).
const BANNED = ['fetch(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'sendBeacon']

const files = readdirSync('dist/assets').filter((name) => /^worker-.*\.js$/.test(name))
if (files.length !== 1) {
  console.error(`Expected one built worker in dist/assets, found ${files.length}. Run npm run build first.`)
  process.exit(1)
}

const code = readFileSync(`dist/assets/${files[0]}`, 'utf8')
const found = BANNED.filter((word) => code.includes(word))
if (found.length > 0) {
  console.error(`${files[0]} contains network access: ${found.join(', ')}`)
  process.exit(1)
}
console.log(`${files[0]} has no network access (${BANNED.length} patterns checked).`)
