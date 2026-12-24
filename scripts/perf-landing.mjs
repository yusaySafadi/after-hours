// Times the first paint of built landing pages, interleaving the builds so machine noise hits each one alike.
// Usage: node scripts/perf-landing.mjs <runs> <dist-folder> [<dist-folder> ...]
// Prints the median first paint and first contentful paint of each build, in milliseconds.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { chromium } from '@playwright/test'

const runs = Number(process.argv[2] ?? 15)
const dists = process.argv.slice(3).map((dir) => path.resolve(dir))
if (dists.length === 0 || dists.some((dist) => !fs.existsSync(path.join(dist, 'index.html')))) throw new Error('build first, then pass the dist folders')

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const servers = await Promise.all(
  dists.map(async (dist) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/after-hours\/?/, '')
      if (rel === '' || rel.endsWith('/')) rel += 'index.html'
      const file = path.join(dist, rel)
      const outside = path.relative(dist, file).startsWith('..')
      if (outside || !fs.existsSync(file)) return res.writeHead(404).end()
      res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
      fs.createReadStream(file).pipe(res)
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    return { server, base: `http://127.0.0.1:${server.address().port}/after-hours/` }
  }),
)

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const browser = await chromium.launch()
try {
  for (const [name, viewport] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]]) {
    const samples = dists.map(() => ({ first: [], contentful: [] }))
    for (let i = 0; i < runs; i++) {
      for (const [index, { base }] of servers.entries()) {
        const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
        const page = await context.newPage()
        await page.goto(base, { waitUntil: 'load' })
        await page.getByRole('heading', { level: 1 }).waitFor()
        await page.waitForTimeout(300)
        const paints = await page.evaluate(() => performance.getEntriesByType('paint').map((e) => [e.name, e.startTime]))
        samples[index].first.push(paints.find(([n]) => n === 'first-paint')?.[1] ?? NaN)
        samples[index].contentful.push(paints.find(([n]) => n === 'first-contentful-paint')?.[1] ?? NaN)
        await context.close()
      }
    }
    samples.forEach(({ first, contentful }, index) => {
      console.log(`${name}px ${dists[index]}: first paint ${median(first).toFixed(0)} ms, first contentful paint ${median(contentful).toFixed(0)} ms (median of ${runs})`)
    })
  }
} finally {
  await browser.close()
  for (const { server } of servers) server.close()
}
