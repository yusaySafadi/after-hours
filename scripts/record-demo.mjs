// Records a short walk through the live demo (made-up data only) as a 1280x800 video, then converts it to a GIF and an MP4.
// Usage: node scripts/record-demo.mjs [site-url] [out-folder]
// Needs ffmpeg. The GIF goes to docs/demo.gif, the MP4 stays in the out folder (default /tmp/ah-demo).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const site = process.argv[2] ?? 'https://yusaysafadi.github.io/after-hours/'
const out = path.resolve(process.argv[3] ?? '/tmp/ah-demo')
const ffmpeg = process.env.FFMPEG ?? 'ffmpeg'
const gif = path.resolve('docs/demo.gif')

fs.mkdirSync(out, { recursive: true })
const work = fs.mkdtempSync(path.join(out, 'rec-'))

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: work, size: { width: 1280, height: 800 } },
  timezoneId: 'UTC',
})
const page = await context.newPage()
const pause = (ms) => page.waitForTimeout(ms)

await page.goto(site)
await page.getByRole('heading', { level: 1 }).waitFor()
await pause(3500)

const slider = page.getByRole('slider')
await slider.scrollIntoViewIfNeeded()
await pause(800)
await slider.focus()
await page.keyboard.press('Home')
await pause(500)
for (let i = 0; i < 24; i++) {
  await page.keyboard.press('ArrowRight')
  await pause(140)
}
await pause(1200)
await page.getByRole('group', { name: 'Year' }).getByRole('button', { name: '2025', exact: true }).click()
await pause(3000)

await page.getByRole('button', { name: 'Explore this week' }).click()
await page.getByTestId('insight-timeline').waitFor()
await pause(3000)

await page.getByTestId('insight-week').scrollIntoViewIfNeeded()
await pause(2500)
await page.locator('.grid .cell.peak').first().hover()
await pause(1000)
await page.locator('.grid .cell.peak').first().click()
await page.getByTestId('hour-filter').waitFor()
await pause(2500)

await page.locator('.conversation-table .open').first().click()
await page.getByTestId('insight-detail').waitFor()
await page.getByTestId('insight-detail').scrollIntoViewIfNeeded()
await pause(3500)

const video = page.video()
await context.close()
await browser.close()
const webm = await video.path()

const mp4 = path.join(out, 'after-hours-demo.mp4')
execFileSync(ffmpeg, ['-y', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4], { stdio: 'inherit' })

const palette = path.join(work, 'palette.png')
const filters = 'fps=10,scale=960:-1:flags=lanczos'
execFileSync(ffmpeg, ['-y', '-i', webm, '-vf', `${filters},palettegen=max_colors=128:stats_mode=diff`, '-frames:v', '1', '-update', '1', palette], { stdio: 'inherit' })
fs.mkdirSync(path.dirname(gif), { recursive: true })
execFileSync(ffmpeg, ['-y', '-i', webm, '-i', palette, '-lavfi', `${filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, gif], { stdio: 'inherit' })
fs.rmSync(work, { recursive: true, force: true })
console.log(`GIF ${(fs.statSync(gif).size / 1e6).toFixed(2)} MB at ${gif}, MP4 at ${mp4}`)
