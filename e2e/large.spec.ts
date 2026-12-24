import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'

// Not the shared fixture: its intro handler runs a role query before every action, which crawls on a page with thousands of buttons.

// 100 times the made-up demo (15,000 conversations).
const SCALE = 100

// The rows are added a chunk at a time (150 per frame). Allow some slack, but nowhere near the whole list.
const MAX_ROWS_PER_FRAME = 300

// Only a backstop, because a wall-clock limit on a shared CI machine is not a reliable check on its own. Before the list was added in chunks this
// first view was one task of about 430 ms on a laptop, and a slower machine only makes that worse. The chunking itself is checked by counting rows per frame.
const BACKSTOP_MS = 400

function writeLargeExport(scale = SCALE) {
  const reports = demoExport(1, scale)
  const folder = join(mkdtempSync(join(tmpdir(), 'after-hours-large-')), 'export')
  for (const name of ['chat_report', 'location_report', 'login_report', 'right_now_report'] as const) {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, `${name}.json`), JSON.stringify(reports[name]))
  }
  return { folder, conversations: analyze(reports).conversationCount }
}

async function countRowsEveryFrame(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { counts: number[] }
    w.counts = []
    const sample = () => {
      w.counts.push(document.querySelector('.conversation-table tbody')?.childElementCount ?? 0)
      requestAnimationFrame(sample)
    }
    sample()
  })
}

const rowCounts = (page: Page) => page.evaluate(() => (window as unknown as { counts: number[] }).counts)

const biggestStep = (counts: number[]) => Math.max(...counts.map((count, i) => count - (counts[i - 1] ?? 0)))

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

async function openFolder(page: Page, folder: string) {
  await page.goto('')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)
  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 60_000 })
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 })
}

const allRowsShown = (page: Page, rows: number) =>
  page.waitForFunction((n) => document.querySelector('.conversation-table tbody')?.childElementCount === n, rows, { timeout: 120_000 })

test('a very large export is added to the page a chunk at a time and every conversation is reachable', async ({ page }) => {
  test.setTimeout(180_000)
  const { folder, conversations } = writeLargeExport()
  await page.goto('')
  await observeLongTasks(page)
  await countRowsEveryFrame(page)

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)
  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 60_000 })
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 })
  const firstView = await longest(page)
  await allRowsShown(page, conversations)

  await page.getByLabel('Time zone for dates and times').selectOption('Pacific/Kiritimati')
  await page.waitForFunction(() => document.querySelector('[data-testid=week-note]')?.textContent?.includes('Kiritimati'), undefined, { timeout: 120_000 })
  await allRowsShown(page, conversations)

  const counts = await rowCounts(page)
  expect(biggestStep(counts)).toBeLessThan(MAX_ROWS_PER_FRAME)
  expect(counts.filter((count, i) => count !== counts[i - 1]).length).toBeGreaterThan(conversations / MAX_ROWS_PER_FRAME)
  await expect(page.locator('.conversation-table')).toHaveAttribute('aria-rowcount', String(conversations + 1))
  expect(firstView).toBeLessThan(BACKSTOP_MS)
})

test('showing every conversation again after a filter still adds rows a chunk at a time', async ({ page }) => {
  test.setTimeout(120_000)
  const { folder, conversations } = writeLargeExport(10)
  await openFolder(page, folder)
  await allRowsShown(page, conversations)

  await page.locator('[data-cell]:not(.step-0)').first().click()
  await page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length < n / 4, conversations)
  await countRowsEveryFrame(page)
  await page.getByRole('button', { name: 'Show all conversations' }).click()
  await allRowsShown(page, conversations)
  expect(biggestStep(await rowCounts(page))).toBeLessThan(MAX_ROWS_PER_FRAME)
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
  expect(await longest(page)).toBeLessThan(BACKSTOP_MS)
})
