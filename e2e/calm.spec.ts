import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

async function demo(page: Page) {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByLabel('Time zone for dates and times').selectOption('UTC')
  return page.getByRole('region', { name: 'Your conversations' })
}

const oneLine = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((el) => el.getClientRects().length))

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('a date and a time never wrap, and they share one line', async ({ page }) => {
    const list = await demo(page)
    await expect(list.locator('tbody tr').first()).toBeVisible()
    for (const selector of ['.conversation-table .start-date', '.conversation-table .start-time']) {
      const lines = await oneLine(page, selector)
      expect(lines.length).toBeGreaterThan(0)
      expect(new Set(lines)).toEqual(new Set([1]))
    }
    const first = list.locator('tbody tr').first()
    const date = (await first.locator('.start-date').boundingBox())!
    const time = (await first.locator('.start-time').boundingBox())!
    expect(Math.abs(date.y - time.y)).toBeLessThan(2)
    expect(time.x).toBeGreaterThan(date.x + date.width)
  })

  test('the date and time hold on one line with the hour column too', async ({ page }) => {
    const list = await demo(page)
    await page.locator('.grid .cell.peak').first().click()
    await expect(page.getByTestId('hour-filter')).toBeVisible()
    const first = list.locator('tbody tr').first()
    const date = (await first.locator('.start-date').boundingBox())!
    const time = (await first.locator('.start-time').boundingBox())!
    expect(Math.abs(date.y - time.y)).toBeLessThan(2)
  })

  test('every row is at least 48 px tall', async ({ page }) => {
    const list = await demo(page)
    const heights = await list.locator('tbody tr').evaluateAll((rows) => rows.slice(0, 40).map((row) => row.getBoundingClientRect().height))
    expect(heights.length).toBe(40)
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(48)
  })

  test('numbers sit against the right edge of their column', async ({ page }) => {
    const list = await demo(page)
    await expect(list.locator('tbody tr td:nth-child(2)').first()).toHaveCSS('text-align', 'right')
    await expect(list.locator('tbody tr td:nth-child(3)').first()).toHaveCSS('text-align', 'right')
    await expect(list.locator('tbody tr td:nth-child(2) .bar-value').first()).toHaveCSS('font-variant-numeric', 'tabular-nums')
  })

  test('the list and the detail split 60 and 40 with a 24 px gap, and the detail stays in view', async ({ page }) => {
    const list = await demo(page)
    await list.locator('[data-open]').first().click()
    const detail = page.getByTestId('conversation-detail')
    await expect(detail.getByRole('heading', { level: 3 })).toBeFocused()
    const grid = await page.locator('.conversations-split').evaluate((el) => {
      const style = getComputedStyle(el)
      return { gap: style.columnGap, columns: style.gridTemplateColumns.split(' ').map(parseFloat), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) }
    })
    // The 24 px of the design is the --s4 step, 1.5rem, which follows the root font size.
    expect(parseFloat(grid.gap)).toBe(1.5 * grid.rem)
    const share = grid.columns[0] / (grid.columns[0] + grid.columns[1])
    expect(share).toBeGreaterThan(0.595)
    expect(share).toBeLessThan(0.605)
    expect(Math.round((await detail.boundingBox())!.width)).toBe(Math.round(grid.columns[1]))
    await expect(detail).toHaveCSS('position', 'sticky')
  })

  test('going back to the list keeps its scroll and focuses the row that was opened', async ({ page }) => {
    await demo(page)
    const region = page.getByRole('region', { name: 'Scrollable conversation list' })
    await region.scrollIntoViewIfNeeded()
    await region.evaluate((el) => el.scrollTo(0, 1200))
    const before = await region.evaluate((el) => el.scrollTop)
    expect(before).toBeGreaterThan(1000)
    const key = await region.evaluate((el) => {
      const top = el.getBoundingClientRect().top + 120
      return [...el.querySelectorAll<HTMLElement>('[data-open]')].find((button) => button.getBoundingClientRect().top > top)!.dataset.open!
    })
    const shown = await region.evaluate((el) => el.scrollTop)

    await page.locator(`[data-open="${key}"]`).click()
    const detail = page.getByTestId('conversation-detail')
    await expect(detail.getByRole('heading', { level: 3 })).toBeFocused()
    await detail.getByRole('button', { name: 'Close conversation' }).click()
    await expect(page.locator(`[data-open="${key}"]`)).toBeFocused()
    expect(Math.abs((await region.evaluate((el) => el.scrollTop)) - shown)).toBeLessThan(2)
  })
})

test.describe('narrow screen', () => {
  test.use({ viewport: { width: 375, height: 800 } })

  test('the date sits above the time, and the rows are at least 48 px tall', async ({ page }) => {
    const list = await demo(page)
    const first = list.locator('tbody tr').first()
    const date = (await first.locator('.start-date').boundingBox())!
    const time = (await first.locator('.start-time').boundingBox())!
    // Inline boxes overlap their neighbouring line by about a pixel depending on where the row lands, so test for a lower line, not a pixel gap.
    expect(time.y).toBeGreaterThan(date.y + date.height / 2)
    expect(Math.abs(time.x - date.x)).toBeLessThan(2)
    for (const selector of ['.conversation-table .start-date', '.conversation-table .start-time']) {
      expect(new Set(await oneLine(page, selector))).toEqual(new Set([1]))
    }
    const heights = await list.locator('tbody tr').evaluateAll((rows) => rows.slice(0, 40).map((row) => row.getBoundingClientRect().height))
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(48)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('the accessible name of a row keeps the date and the time together', async ({ page }) => {
    const list = await demo(page)
    await expect(list.locator('[data-open]').first()).toHaveAccessibleName(/^\d{1,2} [A-Z][a-z]{2} \d{4} · \d\d:\d\d$/)
  })
})

test('the sort headers keep their definitions in the disclosure, not under the words', async ({ page }) => {
  const list = await demo(page)
  await expect(list.locator('.caption')).toHaveCount(0)
  const note = list.locator('details.method').first()
  await note.locator('summary').click()
  await expect(note).toContainText('Size is your message count in that conversation.')
  await expect(note).toContainText('Span is the time from your first message in it to your last.')
  await expect(note).toContainText('Start is the earliest message you sent in it.')
})

test('a chosen hour shows as a chip with its range, and Clear filter resets the list', async ({ page }) => {
  const list = await demo(page)
  const total = await list.locator('tbody tr').count()
  await expect(page.getByTestId('list-summary')).toHaveText(/^150 conversations · [\d,]+ messages sent$/)
  await page.getByTestId('heatmap').getByRole('gridcell', { name: /^Tuesday 23:00,/ }).click()
  const chip = page.getByTestId('hour-filter')
  await expect(chip.locator('.filter-name')).toHaveText('Tuesday 23:00 to 00:00')
  await expect(page.getByTestId('list-summary')).toHaveCount(0)
  await expect(page.getByTestId('insight-list')).toHaveText(/^You sent [\d,]+ messages? across [\d,]+ conversations? during this hour\.$/)
  expect(await list.locator('tbody tr').count()).toBeLessThan(total)
  await chip.getByRole('button', { name: 'Clear filter' }).click()
  await expect(chip).toHaveCount(0)
  await expect(list.locator('tbody tr')).toHaveCount(total)
  await expect(page.getByTestId('list-summary')).toBeVisible()
})
