import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'

// 30 times the made-up demo (4500 conversations). Before long lists were rendered in chunks, this was one task of about 150 ms on a laptop.
const SCALE = 30

// Not the shared fixture: its intro handler runs a role query before every action, which crawls on a page with thousands of buttons.
// The goal is 50 ms. The checks allow twice that, because a CI machine is slower than a laptop and a longtask entry is only reported above 50 ms.
const LIMIT_MS = 100

// Adding the remaining rows in the seconds after the first view costs a little more each frame, because the whole table is laid out again. That is not part of the import, so it gets a looser limit.
const FILL_LIMIT_MS = 200

function writeLargeExport(scale = SCALE) {
  const reports = demoExport(1, scale)
  const folder = join(mkdtempSync(join(tmpdir(), 'after-hours-large-')), 'export')
  for (const name of ['chat_report', 'location_report', 'login_report', 'right_now_report'] as const) {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, `${name}.json`), JSON.stringify(reports[name]))
  }
  return { folder, conversations: analyze(reports).conversationCount }
}

async function observeLongTasks(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { longest: number }
    w.longest = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.longest = Math.max(w.longest, entry.duration)
    }).observe({ type: 'longtask' })
  })
}

const longest = (page: Page) => page.evaluate(() => (window as unknown as { longest: number }).longest)

test('a very large export opens without a long task and every conversation is reachable', async ({ page }) => {
  test.setTimeout(120_000)
  const { folder, conversations } = writeLargeExport()
  await page.goto('')
  await observeLongTasks(page)

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)

  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 60_000 })
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 })
  expect(await longest(page)).toBeLessThan(LIMIT_MS)
  await observeLongTasks(page)
  const table = page.locator('.conversation-table')
  const allRowsShown = () => page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length === n, conversations, { timeout: 60_000 })
  await expect(table).toHaveAttribute('aria-rowcount', String(conversations + 1))
  await allRowsShown()

  await page.getByLabel('Time zone for dates and times').selectOption('Pacific/Kiritimati')
  await expect(page.getByTestId('week-note').filter({ hasText: 'Kiritimati' })).toBeVisible({ timeout: 30_000 })
  await allRowsShown()

  expect(await longest(page)).toBeLessThan(FILL_LIMIT_MS)
})

async function openFolder(page: Page, folder: string) {
  await page.goto('')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)
  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 60_000 })
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 })
}

test('showing every conversation again after a filter still adds rows a chunk at a time', async ({ page }) => {
  test.setTimeout(120_000)
  const { folder, conversations } = writeLargeExport(10)
  await openFolder(page, folder)
  const rows = () => page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length === n, conversations, { timeout: 60_000 })
  await rows()

  await page.locator('[data-cell]:not(.step-0)').first().click()
  await page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length < n / 4, conversations)
  await page.evaluate(() => {
    const w = window as unknown as { counts: number[] }
    w.counts = []
    const sample = () => {
      w.counts.push(document.querySelectorAll('.conversation-table tbody tr').length)
      requestAnimationFrame(sample)
    }
    sample()
  })
  await page.getByRole('button', { name: 'Show all conversations' }).click()
  await rows()
  const counts = await page.evaluate(() => (window as unknown as { counts: number[] }).counts)
  const biggestStep = Math.max(...counts.map((count, i) => count - (counts[i - 1] ?? 0)))
  expect(biggestStep).toBeLessThan(300)
})

test('a conversation with ten thousand messages opens without a long task', async ({ page }) => {
  test.setTimeout(120_000)
  const folder = join(mkdtempSync(join(tmpdir(), 'after-hours-long-')), 'export')
  const start = Date.UTC(2025, 0, 1)
  const messages = Array.from({ length: 10_000 }, (_, i) => ({ time: new Date(start + i * 60_000).toISOString(), type: 'Text', sender: null, body: { text: 'made up' } }))
  mkdirSync(join(folder, 'chat_report'), { recursive: true })
  writeFileSync(join(folder, 'chat_report', 'chat_report.json'), JSON.stringify({ conversations: [{ messages }] }))
  await openFolder(page, folder)
  await observeLongTasks(page)
  await page.locator('[data-open]').first().click()
  await page.waitForFunction(() => document.querySelectorAll('.message-timeline li').length === 10_000, undefined, { timeout: 60_000 })
  expect(await longest(page)).toBeLessThan(LIMIT_MS)
})
