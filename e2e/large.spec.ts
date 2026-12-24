import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'

// 30 times the made-up demo (4500 conversations). Before long lists were rendered in chunks, this was one task of about 150 ms on a laptop.
const SCALE = 30

// Not the shared fixture: its intro handler runs a role query before every action, which crawls on a page with thousands of buttons.
// The goal is 50 ms. The check allows twice that, because a CI machine is slower than a laptop and a longtask entry is only reported above 50 ms.
const LIMIT_MS = 100

function writeLargeExport() {
  const reports = demoExport(1, SCALE)
  const folder = join(mkdtempSync(join(tmpdir(), 'after-hours-large-')), 'export')
  for (const name of ['chat_report', 'location_report', 'login_report', 'right_now_report'] as const) {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, `${name}.json`), JSON.stringify(reports[name]))
  }
  return { folder, conversations: analyze(reports).conversationCount }
}

test('a very large export opens without a long task and every conversation is reachable', async ({ page }) => {
  test.setTimeout(120_000)
  const { folder, conversations } = writeLargeExport()
  await page.goto('')
  await page.evaluate(() => {
    const w = window as unknown as { longest: number }
    w.longest = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.longest = Math.max(w.longest, entry.duration)
    }).observe({ type: 'longtask' })
  })

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)

  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 60_000 })
  await expect(page.getByTestId('total')).toBeVisible({ timeout: 60_000 })
  const table = page.locator('.conversation-table')
  const allRowsShown = () => page.waitForFunction((n) => document.querySelectorAll('.conversation-table tbody tr').length === n, conversations, { timeout: 60_000 })
  await expect(table).toHaveAttribute('aria-rowcount', String(conversations + 1))
  await allRowsShown()

  await page.getByLabel('Time zone for dates and times').selectOption('Pacific/Kiritimati')
  await expect(page.getByTestId('week-note').filter({ hasText: 'Kiritimati' })).toBeVisible({ timeout: 30_000 })
  await allRowsShown()

  const longest = await page.evaluate(() => (window as unknown as { longest: number }).longest)
  expect(longest).toBeLessThan(LIMIT_MS)
})
