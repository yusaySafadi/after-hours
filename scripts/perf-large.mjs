// Times a large made-up export through a built app. Usage: node scripts/perf-large.mjs [dist-folder] [scale] [runs]
// Scale is how many times bigger than the made-up demo (150 conversations). Prints the median of each timing, in milliseconds.
import fs from 'node:fs'
import http from 'node:http'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { demoExport } from '../src/core/demo.ts'

const dist = path.resolve(process.argv[2] ?? 'dist')
const scale = Number(process.argv[3] ?? 60)
const runs = Number(process.argv[4] ?? 5)
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('build first, then pass the dist folder')

const reports = demoExport(1, scale)
const folder = path.join(mkdtempSync(path.join(os.tmpdir(), 'after-hours-perf-')), 'export')
for (const name of ['chat_report', 'location_report', 'login_report', 'right_now_report']) {
  mkdirSync(path.join(folder, name), { recursive: true })
  writeFileSync(path.join(folder, name, `${name}.json`), JSON.stringify(reports[name]))
}
const conversations = reports.chat_report.conversations.length

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/after-hours\/?/, '')
  if (rel === '' || rel.endsWith('/')) rel += 'index.html'
  const file = path.join(dist, rel)
  if (!file.startsWith(dist) || !fs.existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}/after-hours/`

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const samples = { import: [], zone: [], listFilled: [], longestTask: [] }
const browser = await chromium.launch()
try {
  for (let i = 0; i < runs; i++) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    // Both times are taken inside the page, because polling from outside is slowed down while rows are still being added.
    await page.addInitScript(() => {
      window.__marks = {}
      const watch = (event, selector, mark) =>
        addEventListener(
          event,
          (e) => {
            if (!(e.target instanceof Element) || !e.target.matches(selector)) return
            const start = performance.now()
            const seen = new MutationObserver(() => {
              const done = mark === 'import' ? document.querySelector('.number') : document.querySelector('[data-testid=week-note]')?.textContent?.includes('Kiritimati')
              if (!done) return
              window.__marks[mark] = Math.round(performance.now() - start)
              seen.disconnect()
            })
            seen.observe(document, { childList: true, subtree: true, characterData: true })
          },
          true,
        )
      watch('change', '[data-testid=export-folder]', 'import')
      watch('change', 'select', 'zone')
      window.__longest = 0
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__longest = Math.max(window.__longest, e.duration)
      }).observe({ type: 'longtask', buffered: true })
    })
    await page.goto(base)
    const t0 = Date.now()
    await page.getByTestId('export-folder').setInputFiles(folder)
    await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 180000 })
    await page.locator('.number').waitFor({ timeout: 180000 })
    samples.import.push(await page.evaluate(() => window.__marks.import))
    await page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length === n, conversations, { timeout: 180000 })
    samples.listFilled.push(Date.now() - t0)

    await page.getByLabel('Time zone for dates and times').selectOption('Pacific/Kiritimati')
    await page.getByTestId('week-note').filter({ hasText: 'Kiritimati' }).waitFor({ timeout: 60000 })
    samples.zone.push(await page.evaluate(() => window.__marks.zone))
    await page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length === n, conversations, { timeout: 180000 })
    samples.longestTask.push(Math.round(await page.evaluate(() => window.__longest)))
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
console.log(
  JSON.stringify({
    conversations,
    runs,
    importMsMedian: median(samples.import),
    importUntilEveryRowShownMsMedian: median(samples.listFilled),
    zoneChangeMsMedian: median(samples.zone),
    longestMainThreadTaskMsMedian: median(samples.longestTask),
  }),
)
