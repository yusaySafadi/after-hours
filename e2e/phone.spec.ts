import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from './fixtures'
import { test as plain } from '@playwright/test'
import type { Page } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'

const result = analyze(demoExport(), { timeZone: 'UTC' })

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'UTC' })

async function swipe(page: Page, from: number, to: number) {
  const cdp = await page.context().newCDPSession(page)
  const y = 300
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] })
  for (let step = 1; step <= 5; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + ((to - from) * step) / 5, y }] })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('the week is 7 days by 6 four-hour blocks, adding up to the same total', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const week = page.getByRole('region', { name: 'Your week' })
  const blocks = week.getByTestId('week-blocks')
  await expect(blocks.locator('tbody tr')).toHaveCount(7)
  await expect(blocks.locator('tbody tr').first().locator('td')).toHaveCount(6)
  await expect(blocks.getByRole('columnheader', { name: '00:00 to 03:59' })).toHaveCount(1)
  await expect(blocks.getByRole('columnheader', { name: '20:00 to 23:59' })).toHaveCount(1)
  await expect(week.getByTestId('heatmap')).toHaveCount(0)

  const texts = await blocks.locator('tbody td').allInnerTexts()
  const counts = texts.map((text) => Number(text.replaceAll(',', '')))
  const monday = result.week.cells[0]
  const mondayBlocks = [0, 1, 2, 3, 4, 5].map((block) => monday.slice(block * 4, block * 4 + 4).reduce((a, b) => a + b, 0))
  expect(counts.slice(0, 6)).toEqual(mondayBlocks)
  expect(counts.reduce((a, b) => a + b, 0)).toBe(result.totalMessages)
  await expect(week.getByTestId('legend').getByRole('listitem').first()).toHaveText('No messages')
  expect(await noSideways(page)).toBe(true)
})

test('the week note explains the blocks and the width they start at', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const week = page.getByRole('region', { name: 'Your week' })
  await week.getByText('How this is counted').click()
  await expect(week).toContainText('640 pixels wide or narrower, the day has 6 blocks of 4 hours')
})

test('a wide screen keeps the 24 hour heatmap', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const week = page.getByRole('region', { name: 'Your week' })
  await expect(week.getByTestId('cell')).toHaveCount(7 * 24)
  await expect(week.getByTestId('week-blocks')).toHaveCount(0)
})

test('the list and a conversation are separate screens, and the back button and browser back both return', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.scrollIntoViewIfNeeded()
  const row = list.locator('[data-open]').nth(2)
  const key = await row.getAttribute('data-open')
  const scrolled = await page.evaluate(() => window.scrollY)
  expect(scrolled).toBeGreaterThan(0)

  await row.tap()
  const detail = page.getByTestId('conversation-detail')
  await expect(detail.getByRole('heading', { level: 3 })).toBeFocused()
  await expect(list).toBeHidden()
  await expect(page.getByRole('region', { name: 'Your week' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Back to your conversations' })).toBeVisible()
  expect(await noSideways(page)).toBe(true)

  await page.getByRole('button', { name: 'Back to your conversations' }).tap()
  await expect(list).toBeVisible()
  await expect(page.locator(`[data-open="${key}"]`)).toBeFocused()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(60)

  await page.locator(`[data-open="${key}"]`).tap()
  await expect(list).toBeHidden()
  await page.goBack()
  await expect(list).toBeVisible()
  await expect(page.locator(`[data-open="${key}"]`)).toBeFocused()
  await expect(page.getByTestId('total')).toBeVisible()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(60)
})

test('going back from a conversation does not leave the Explorer when the back button was used', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await page.getByRole('button', { name: 'Back to your conversations' }).tap()
  await list.locator('[data-open]').first().tap()
  await page.goBack()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(list).toBeVisible()
})

test('the list position comes back even when the browser does not restore it', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => (history.scrollRestoration = 'manual'))
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.scrollIntoViewIfNeeded()
  const scrolled = await page.evaluate(() => window.scrollY)
  expect(scrolled).toBeGreaterThan(0)
  await list.locator('[data-open]').nth(2).tap()
  await expect(list).toBeHidden()
  await page.getByRole('button', { name: 'Back to your conversations' }).tap()
  await expect(list).toBeVisible()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(60)
})

plain('the intro buttons are large and a swipe moves between slides', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('What your export covers')
  for (const name of ['Next', 'Skip intro']) {
    const box = await page.getByRole('button', { name }).boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
  await swipe(page, 320, 60)
  await expect(title).toHaveText('How much you wrote')
  await swipe(page, 60, 320)
  await expect(title).toHaveText('What your export covers')
})

plain('the intro can be walked through by tapping', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const title = page.getByRole('heading', { level: 1 })
  await page.getByRole('button', { name: 'Next' }).tap()
  await expect(title).toHaveText('How much you wrote')
  await page.getByText('How this is counted').first().tap()
  await expect(title).toHaveText('How much you wrote')
  expect(await noSideways(page)).toBe(true)
  await page.getByRole('button', { name: 'Skip intro' }).tap()
  await expect(page.getByTestId('total')).toBeVisible()
})

plain('the intro fits a phone with no sideways scroll on every slide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  for (let slide = 0; slide < 4; slide++) {
    expect(await noSideways(page)).toBe(true)
    await page.getByRole('button', { name: 'Next' }).click()
  }
  expect(await noSideways(page)).toBe(true)
})

test('the evening blocks are on screen and every block is at least 24 by 24 pixels', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const blocks = page.getByTestId('week-blocks')
  const evening = blocks.locator('tbody tr').first().locator('td').last()
  const box = (await evening.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  for (const cell of await blocks.locator('tbody td').all()) {
    const size = (await cell.boundingBox())!
    expect(size.width).toBeGreaterThanOrEqual(24)
    expect(size.height).toBeGreaterThanOrEqual(24)
  }
})

test.describe('without the mobile viewport', () => {
  test.use({ isMobile: false })

  test('nothing makes the page scroll sideways at 320 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('')
    await page.getByRole('button', { name: 'Try with made-up data' }).click()
    await page.getByRole('region', { name: 'Your week' }).scrollIntoViewIfNeeded()
    expect(await noSideways(page)).toBe(true)
  })
})

test('the timeline legend stays inside the screen', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  for (const item of await page.locator('.timeline .legend li').all()) {
    const box = (await item.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  }
})

plain('on a touch screen Back is not filled by a leftover hover', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.getByRole('button', { name: 'Next' }).tap()
  const back = page.getByRole('button', { name: 'Back' })
  await expect(back).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('back, forward and back again keeps the list position and focuses the conversation on forward', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => (history.scrollRestoration = 'manual'))
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.scrollIntoViewIfNeeded()
  const scrolled = await page.evaluate(() => window.scrollY)
  await list.locator('[data-open]').nth(2).tap()
  await page.goBack()
  await expect(list).toBeVisible()
  await page.goForward()
  await expect(list).toBeHidden()
  await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeFocused()
  await page.goBack()
  await expect(list).toBeVisible()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(60)
})

test('forward after clearing the export does not open a conversation of the old one', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await page.goBack()
  await page.getByRole('button', { name: 'Clear and close' }).tap()
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
  await page.goForward()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(list).toBeVisible()
})

test('an ignored old entry does not trap Back on a conversation', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await page.goBack()
  await page.getByRole('button', { name: 'Clear and close' }).tap()
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.goForward()
  await list.locator('[data-open]').first().tap()
  await expect(list).toBeHidden()
  await page.goBack()
  await expect(list).toBeVisible()
})

test('forward after a reload and a new import does not open an old conversation', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await page.goBack()
  await page.reload()
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.goForward()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(list).toBeVisible()
})

test('narrowing the screen on the check page adds no history entry', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.getByRole('region', { name: 'Scrollable conversation list' }).locator('[data-open]').first().click()
  await page.getByRole('link', { name: 'Check it yourself' }).click()
  await expect(page).toHaveURL(/#check$/)
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goBack()
  await expect(page).not.toHaveURL(/#check/)
})

test('a time zone change after a resize leaves focus and scroll where they were', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeFocused()
  await page.setViewportSize({ width: 800, height: 800 })
  const zone = page.getByLabel('Time zone for dates and times')
  await zone.scrollIntoViewIfNeeded()
  await zone.focus()
  const scrolled = await page.evaluate(() => window.scrollY)
  await zone.selectOption('Pacific/Kiritimati')
  await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeVisible()
  await page.waitForTimeout(300)
  await expect(zone).toBeFocused()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThan(5)
})

test('choosing another conversation updates the history entry', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  const heading = page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })
  await list.locator('[data-open]').nth(0).click()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(list).toBeHidden()
  await page.setViewportSize({ width: 800, height: 800 })
  await list.locator('[data-open]').nth(1).click()
  const second = await heading.innerText()
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goBack()
  await expect(list).toBeVisible()
  await page.goForward()
  await expect(heading).toHaveText(second)
})

test('forward in the browser reopens the conversation that back closed', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').nth(1).tap()
  const heading = page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })
  const title = await heading.innerText()
  await page.goBack()
  await expect(list).toBeVisible()
  await page.goForward()
  await expect(list).toBeHidden()
  await expect(heading).toHaveText(title)
})

test('a conversation opened on a wide screen still has a back step once the screen turns narrow', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().click()
  await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(list).toBeHidden()
  await page.goBack()
  await expect(list).toBeVisible()
  await expect(page.getByTestId('total')).toBeVisible()
})

test('every block count has readable contrast', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByTestId('week-blocks')).toBeVisible()
  const ratios = await page.getByTestId('week-blocks').locator('tbody td').evaluateAll((cells) => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => (value.startsWith('color(') ? Number(n) * 255 : Number(n)))
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return cells
      .filter((cell) => cell.textContent)
      .map((cell) => {
        const style = getComputedStyle(cell)
        const [a, b] = [light(parse(style.color)), light(parse(style.backgroundColor))].sort((x, y) => y - x)
        return (a + 0.05) / (b + 0.05)
      })
  })
  expect(ratios.length).toBeGreaterThan(0)
  expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5)
})

test('a stale history entry from before a reload does not make Back leave the Explorer', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => history.replaceState({ conversation: 3 }, ''))
  await page.reload()
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const list = page.getByRole('region', { name: 'Scrollable conversation list' })
  await list.locator('[data-open]').first().tap()
  await page.getByRole('button', { name: 'Back to your conversations' }).tap()
  await expect(list).toBeVisible()
  await expect(page.getByTestId('total')).toBeVisible()
})

test('visiting another page and coming back keeps an open conversation on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.getByRole('region', { name: 'Scrollable conversation list' }).locator('[data-open]').first().click()
  const heading = page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })
  await expect(heading).toBeVisible()
  await page.getByRole('link', { name: 'Check it yourself' }).click()
  await page.goBack()
  await expect(heading).toBeVisible()
})

test('an hour picked on a wide screen does not keep filtering once the blocks show', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const busy = page.locator('[data-cell^="0-"]:not(.step-0)').first()
  await busy.click()
  await expect(page.getByTestId('hour-filter')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(page.getByTestId('week-blocks')).toBeVisible()
  await expect(page.getByTestId('hour-filter')).toHaveCount(0)
})

test.describe('a block with thousands of messages', () => {
  test.use({ isMobile: false })

  for (const width of [320, 390]) {
    test(`keeps every count inside its cell at ${width}px`, async ({ page }) => {
      const folder = join(mkdtempSync(join(tmpdir(), 'after-hours-blocks-')), 'export')
      mkdirSync(join(folder, 'chat_report'), { recursive: true })
      const at = (hour: number) => ({ time: `2024-01-01T${String(hour).padStart(2, '0')}:30:00.000Z`, type: 'Text', body: { text: 'a' } })
      const distinct = (index: number) => ({ time: new Date(Date.UTC(2024, 0, 1, 1, 0, 0) + index * 250).toISOString(), type: 'Text', body: { text: 'a' } })
      const messages = [...Array.from({ length: 12345 }, (_, index) => distinct(index)), at(9), at(21)]
      writeFileSync(join(folder, 'chat_report', 'chat_report.json'), JSON.stringify({ conversations: [{ messages }] }))

      await page.setViewportSize({ width, height: 800 })
      await page.goto('')
      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: 'Open your export' }).click()
      await (await chooser).setFiles(folder)
      const blocks = page.getByTestId('week-blocks')
      await expect(blocks).toBeVisible({ timeout: 30_000 })
      await expect(blocks.locator('tbody td').first()).toHaveText('12,345')

      const overflowing = await blocks.locator('tbody td').evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth).map((cell) => cell.textContent))
      expect(overflowing).toEqual([])
      expect(await noSideways(page)).toBe(true)
      const box = (await blocks.locator('tbody td').first().boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(24)
      expect(box.height).toBeGreaterThanOrEqual(24)
    })
  }
})
