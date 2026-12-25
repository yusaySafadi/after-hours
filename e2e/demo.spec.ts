import { expect, test } from './fixtures'
import { analyze } from '../src/core/analyze'
import { busiestCells } from '../src/core/insights'
import { demoExport } from '../src/core/demo'

test('landing, demo, clear and close', async ({ page }) => {
  await page.goto('')
  await expect(page.getByText('Not affiliated with Grindr')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
  await expect(page.getByText('Made-up data', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()
  await expect(page.getByText(/messages sent between/)).toBeVisible()

  await page.getByRole('button', { name: 'Clear and close' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await expect(page.getByText('Made-up data', { exact: true })).toHaveCount(0)
  const stored = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookies: document.cookie,
    databases: (await indexedDB.databases()).length,
  }))
  expect(stored).toEqual({ local: 0, session: 0, cookies: '', databases: 0 })
})

test('footer links the build commit to the source', async ({ page }) => {
  await page.goto('')
  const link = page.getByTestId('commit')
  await expect(link).toHaveAttribute('href', /^https:\/\/github\.com\/yusaySafadi\/after-hours\/commit\/[0-9a-f]{40}$/)
  const sha = (await link.getAttribute('href'))!.split('/').pop()!
  await expect(link).toHaveText(sha.slice(0, 7))
  await expect(page.getByRole('contentinfo')).toContainText(`Built from commit ${sha.slice(0, 7)}. Check it yourself`)
})

test('demo works from the keyboard', async ({ page }) => {
  await page.goto('')
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Explore the demo' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await expect(page.locator('#title')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'How the total is worked out' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('summary:focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Time zone for dates and times')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region', { name: 'Your week' }).getByRole('button', { name: 'Show as a table' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'How the busiest hour is worked out' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region', { name: 'Scrollable week view' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('[data-cell="0-0"]')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('summary:focus')).toHaveCount(1)
  for (const name of ['Days', 'Weeks', 'Months']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('region', { name: 'Your months' }).getByRole('button', { name })).toBeFocused()
  }
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region', { name: 'Your months' }).getByRole('button', { name: 'Show as a table' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region', { name: 'Scrollable month view' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('summary:focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(page.locator('summary:focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region', { name: 'Scrollable conversation list' })).toBeFocused()
  for (const name of ['Start', 'Size', 'Span']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name })).toBeFocused()
  }
  await page.keyboard.press('Tab')
  await expect(page.locator('.conversation-table .open').first()).toBeFocused()
  await page.locator('.conversation-table .open').last().focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('summary:focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Clear and close' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Explore the demo' })).toBeVisible()
})

test('makes no request to another origin and ships the strict policy', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== origin) foreign.push(url)
  })

  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await page.getByRole('button', { name: 'Clear and close' }).click()
  await page.getByRole('contentinfo').getByRole('link', { name: 'Check it yourself' }).click()
  await expect(page.getByRole('heading', { name: 'Check it yourself' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(foreign).toEqual([])

  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(policy).toBe(
    "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
  )
})

test('check page is reachable from the landing page and the footer by keyboard', async ({ page }) => {
  await page.goto('')
  const heading = page.getByRole('heading', { name: 'Check it yourself' })

  await page.getByRole('link', { name: 'How privacy works' }).focus()
  await page.keyboard.press('Enter')
  await expect(heading).toBeFocused()
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeFocused()

  await page.getByRole('contentinfo').getByRole('link', { name: 'Check it yourself' }).focus()
  await page.keyboard.press('Enter')
  await expect(heading).toBeFocused()

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
})

test('the check page steps lead to the demo after a reload', async ({ page }) => {
  await page.goto('#check')
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()
})

test('check page explains each browser, links the source and shows the policy', async ({ page }) => {
  await page.goto('#check')
  for (const name of ['Chrome', 'Safari', 'Firefox']) {
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: 'All the source code' })).toHaveAttribute('href', 'https://github.com/yusaySafadi/after-hours')
  const commit = page.getByTestId('check-commit')
  await expect(commit).toHaveAttribute('href', /^https:\/\/github\.com\/yusaySafadi\/after-hours\/commit\/[0-9a-f]{40}$/)
  await expect(commit).toHaveAttribute('href', (await page.getByTestId('commit').getAttribute('href'))!)

  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  const rules = policy!.split('; ')
  await expect(page.getByTestId('rule')).toHaveCount(rules.length)
  for (const rule of rules) await expect(page.getByTestId('rule').filter({ hasText: rule })).toHaveCount(1)
  await expect(page.getByText('The page can only make network requests to this site.', { exact: false })).toBeVisible()
})

test('the viewing time zone defaults to the browser and changes the dates without reading again', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const picker = page.getByLabel('Time zone for dates and times')
  const browserZone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
  await expect(picker).toHaveValue(browserZone)

  const long = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
  for (const zone of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
    const expected = analyze(demoExport(), { timeZone: zone })
    await picker.selectOption(zone)
    await expect(page.getByText(`between ${long(expected.firstDate!)} and ${long(expected.lastDate!)}`)).toBeVisible()
  }

  await picker.focus()
  await expect(picker).toBeFocused()
  await page.getByRole('button', { name: 'Clear and close' }).click()
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByLabel('Time zone for dates and times')).toHaveValue(browserZone)
})

test.describe('in a browser outside UTC', () => {
  test.use({ timezoneId: 'Europe/Berlin' })

  test('UTC can still be chosen as the viewing time zone', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    const picker = page.getByLabel('Time zone for dates and times')
    await expect(picker).toHaveValue('Europe/Berlin')
    await picker.selectOption('UTC')
    await expect(picker).toHaveValue('UTC')
  })
})

test('shows what the demo covers, an empty report, the history note and the panel', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const coverage = page.getByRole('region', { name: 'What your export covers' })
  await expect(coverage.getByRole('listitem')).toHaveCount(4)
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Right Now report' })).toContainText('Empty')
  await expect(coverage.getByText(/^Chat history starts on /)).toBeVisible()
  await expect(coverage.getByText(/since you|joined|sign/i)).toHaveCount(0)

  const panel = page.getByRole('region', { name: "What this export can't tell you" })
  await expect(panel).toContainText('only holds the messages you sent')
  await expect(panel).toContainText('reply rates')
})

test('coverage dates follow the viewing time zone without reading again', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const long = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
  const picker = page.getByLabel('Time zone for dates and times')
  const coverage = page.getByRole('region', { name: 'What your export covers' })
  for (const zone of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
    const expected = analyze(demoExport(), { timeZone: zone })
    await picker.selectOption(zone)
    for (const row of expected.coverage.filter((r) => r.firstDate)) {
      await expect(coverage.getByRole('listitem').filter({ hasText: row.label })).toContainText(coverageText(row.firstDate!, row.lastDate!, long))
    }
    await expect(coverage.getByText(`Chat history starts on ${long(expected.firstDate!)}.`)).toBeVisible()
  }
})

function coverageText(first: string, last: string, long: (iso: string) => string) {
  return first === last ? `Only ${long(first)}` : `${long(first)} to ${long(last)}`
}

test('shows the week as a heatmap with a legend and a note, and as a table by keyboard', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const week = page.getByRole('region', { name: 'Your week' })
  const grid = week.getByTestId('heatmap')
  await expect(grid.getByTestId('cell')).toHaveCount(7 * 24)
  await expect(grid.getByText('Mon', { exact: true })).toHaveCount(1)
  await expect(grid.getByRole('gridcell', { name: /^Monday 00:00, [\d,]+ messages?$/ })).toHaveCount(1)
  await expect(week.getByTestId('legend').getByRole('listitem').first()).toHaveText('No messages')
  expect(await week.getByTestId('legend').getByRole('listitem').count()).toBeGreaterThan(1)
  await expect(week.getByTestId('week-note')).toContainText('Each row is one calendar day, midnight to midnight.')
  await expect(week.getByTestId('week-note')).not.toContainText('18:00')

  const total = Number((await page.getByTestId('total').innerText()).replaceAll(',', ''))
  const toggle = week.getByRole('button', { name: 'Show as a table' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  const table = week.getByRole('table', { name: 'Messages by weekday and hour' })
  await expect(table.locator('tbody tr')).toHaveCount(7)
  await expect(table.locator('thead th[scope="col"]')).toHaveCount(25)
  await expect(table.locator('thead th[scope="col"]').first()).toHaveText('Weekday')
  await expect(table.locator('tbody th[scope="row"]')).toHaveCount(7)
  const counts = await table.locator('tbody td').allInnerTexts()
  expect(counts).toHaveLength(7 * 24)
  expect(counts.reduce((sum, text) => sum + Number(text.replaceAll(',', '')), 0)).toBe(total)
  await expect(week.getByTestId('heatmap')).toHaveCount(0)

  await expect(week.getByRole('button', { name: 'Show as a heatmap' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(week.getByTestId('heatmap')).toBeVisible()
  await expect(table).toHaveCount(0)
})

test('changing the viewing time zone changes the heatmap without reading again', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const picker = page.getByLabel('Time zone for dates and times')
  const week = page.getByRole('region', { name: 'Your week' })
  for (const zone of ['UTC', 'Pacific/Kiritimati']) {
    await picker.selectOption(zone)
    await expect(week.getByTestId('week-note')).toContainText(`Hours are in ${zone.replaceAll('_', ' ')}.`)
    const analysis = analyze(demoExport(), { timeZone: zone }).week
    const expected = analysis.cells
    const peaks = new Set(busiestCells(analysis).map(({ row, hour }) => `${row}-${hour}`))
    const labels = await week.getByTestId('cell').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-label')))
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    expect(labels).toEqual(
      expected.flatMap((row, day) => row.map((count, hour) => `${days[day]} ${String(hour).padStart(2, '0')}:00, ${count === 1 ? '1 message' : `${count.toLocaleString('en-GB')} messages`}${peaks.has(`${day}-${hour}`) ? ', busiest hour' : ''}`)),
    )
  }
  const kiritimati = await week.getByTestId('cell').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-label')))
  await picker.selectOption('UTC')
  await expect(week.getByTestId('week-note')).toContainText('Hours are in UTC.')
  const back = await week.getByTestId('cell').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-label')))
  expect(back).not.toEqual(kiritimati)
})

test('shows the months as a timeline with partial edges, and as a table by keyboard', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const months = page.getByRole('region', { name: 'Your months' })
  const items = months.getByTestId('month')
  await expect(items.first()).toBeAttached()
  const monthCount = await items.count()
  expect(monthCount).toBeGreaterThan(12)
  await expect(items.first().locator('.sr-only')).toHaveText(/^March 2023: \d+ messages?, partial month$/)
  await expect(items.last().locator('.sr-only')).toHaveText(/^December 2026: \d+ messages?, partial month$/)
  await expect(items.nth(3).locator('.sr-only')).toHaveText(/^June 2023: \d+ messages?, whole month in the export$/)
  await expect(months.getByRole('list', { name: 'Month marks' }).getByRole('listitem')).toHaveCount(3)

  const total = Number((await page.getByTestId('total').innerText()).replaceAll(',', ''))
  const toggle = months.getByRole('button', { name: 'Show as a table' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  const table = months.getByRole('table', { name: 'Messages sent in each month' })
  await expect(table.locator('tbody tr')).toHaveCount(monthCount)
  const counts = await table.locator('tbody tr td:nth-child(2)').allInnerTexts()
  expect(counts.reduce((sum, text) => sum + Number(text.replaceAll(',', '')), 0)).toBe(total)
  await expect(table.getByRole('rowheader').first()).toHaveText('March 2023')
  await expect(months.getByTestId('timeline')).toHaveCount(0)

  await expect(months.getByRole('button', { name: 'Show as a chart' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(months.getByTestId('timeline')).toBeVisible()
})

test('changing the viewing time zone changes the months without reading again', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const picker = page.getByLabel('Time zone for dates and times')
  const months = page.getByRole('region', { name: 'Your months' })
  const counts = async () =>
    (await months.getByTestId('month').locator('.sr-only').allInnerTexts()).map((text) => Number(/: ([\d,]+) message/.exec(text)![1].replaceAll(',', '')))
  const seen: number[][] = []
  for (const zone of ['UTC', 'Pacific/Kiritimati']) {
    await picker.selectOption(zone)
    const expected = analyze(demoExport(), { timeZone: zone }).timeline.month.map((m) => m.count)
    await expect.poll(counts).toEqual(expected)
    seen.push(expected)
  }
  expect(seen[0]).not.toEqual(seen[1])
})

test.describe('conversation list', () => {
  const sizes = async (list: import('@playwright/test').Locator) => (await list.locator('tbody tr td:nth-child(2) .bar-value').allInnerTexts()).map((text) => Number(text.replaceAll(',', '')))

  test('lists every conversation by start and size, with no header subtitles and no names', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    const list = page.getByRole('region', { name: 'Your conversations' })
    await expect(list.locator('tbody tr')).toHaveCount(150)
    await expect(list.locator('.caption')).toHaveCount(0)
    await expect(list.getByText('Messages you sent', { exact: true })).toHaveCount(0)
    await expect(list.getByText('From first to last message', { exact: true })).toHaveCount(0)
    const headers = list.getByRole('columnheader')
    await expect(headers.nth(0).getByRole('button')).toHaveAccessibleName('Start (first message)')
    await expect(headers.nth(1).getByRole('button')).toHaveAccessibleName('Size (messages you sent)')
    await expect(headers.nth(2).getByRole('button')).toHaveAccessibleName('Span (first to last message)')
    for (const start of await list.locator('tbody tr td:first-child').allInnerTexts()) expect(start).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4} · \d\d:\d\d$/)
    await expect(list.getByText(/conversation \d|opener|match/i)).toHaveCount(0)
  })

  test('starts newest first and sorts by size, span and start from the keyboard', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    const list = page.getByRole('region', { name: 'Your conversations' })
    await expect(list.getByRole('columnheader', { name: /Start/ })).toHaveAttribute('aria-sort', 'descending')

    await list.getByRole('button', { name: 'Size' }).focus()
    await page.keyboard.press('Enter')
    await expect(list.getByRole('columnheader', { name: /Size/ })).toHaveAttribute('aria-sort', 'descending')
    const bySize = await sizes(list)
    expect(bySize).toEqual([...bySize].sort((a, b) => b - a))
    await page.keyboard.press('Enter')
    await expect(list.getByRole('columnheader', { name: /Size/ })).toHaveAttribute('aria-sort', 'ascending')
    const smallFirst = await sizes(list)
    expect(smallFirst).toEqual([...smallFirst].sort((a, b) => a - b))

    await list.getByRole('button', { name: 'Span' }).focus()
    await page.keyboard.press('Space')
    await expect(list.getByRole('columnheader', { name: /Span/ })).toHaveAttribute('aria-sort', 'descending')
    await expect(list.getByRole('columnheader', { name: /Size/ })).toHaveAttribute('aria-sort', 'none')
    const bars = await list.locator('tbody tr td:nth-child(3) .bar > span').evaluateAll((els) => els.map((el) => parseFloat((el as HTMLElement).style.width)))
    expect(bars).toEqual([...bars].sort((a, b) => b - a))
    expect(bars[0]).toBe(100)

    await list.getByRole('button', { name: 'Start' }).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(list.getByRole('columnheader', { name: /Start/ })).toHaveAttribute('aria-sort', 'ascending')
  })

  test('shows a prompt in the detail area beside the list on a wide screen only', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    const detail = page.getByTestId('conversation-detail')
    await expect(detail).toBeVisible()
    await expect(detail).toHaveText('Choose a conversation to see how it unfolded.')
    const table = page.locator('.conversation-table')
    expect((await table.boundingBox())!.x + (await table.boundingBox())!.width).toBeLessThanOrEqual((await detail.boundingBox())!.x)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

    await page.setViewportSize({ width: 390, height: 800 })
    await expect(detail).toBeHidden()
    await expect(page.locator('.conversation-table')).toBeVisible()
  })

  test('start labels follow the viewing time zone without reading again', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    const list = page.getByRole('region', { name: 'Your conversations' })
    const picker = page.getByLabel('Time zone for dates and times')
    const newest = list.locator('tbody tr td:first-child').first()
    await picker.selectOption('Pacific/Pago_Pago')
    await expect(newest).toHaveText('9 Dec 2026 · 05:43')
    await picker.selectOption('Pacific/Kiritimati')
    await expect(newest).toHaveText('10 Dec 2026 · 06:43')
  })
})

test.describe('bounded tables', () => {
  const VIEWPORT = { width: 1280, height: 800 }
  const MAX_REGION = VIEWPORT.height * 0.6

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(VIEWPORT)
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
  })

  test('the conversation list scrolls inside a bounded region and keeps its header in view', async ({ page }) => {
    const region = page.getByRole('region', { name: 'Scrollable conversation list' })
    await expect(region.locator('tbody tr')).toHaveCount(150)
    expect((await region.boundingBox())!.height).toBeLessThanOrEqual(MAX_REGION + 1)
    expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(5000)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

    await region.scrollIntoViewIfNeeded()
    await region.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    const sort = region.getByRole('button', { name: 'Size' })
    await expect(sort).toBeInViewport()
    const box = (await region.boundingBox())!
    const header = (await sort.boundingBox())!
    expect(header.y).toBeGreaterThanOrEqual(box.y)
    expect(header.y + header.height).toBeLessThanOrEqual(box.y + box.height)
    await expect(page.getByTestId('conversation-detail')).toBeInViewport()
  })

  test('the timeline table scrolls inside a bounded region and keeps its header in view', async ({ page }) => {
    const months = page.getByRole('region', { name: 'Your months' })
    await months.getByRole('button', { name: 'Show as a table' }).click()
    const region = months.getByRole('region', { name: 'Scrollable month view' })
    await expect(region.locator('tbody tr').first()).toBeVisible()
    expect((await region.boundingBox())!.height).toBeLessThanOrEqual(MAX_REGION + 1)

    await region.scrollIntoViewIfNeeded()
    await region.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    const heading = region.getByRole('columnheader', { name: 'Messages sent' })
    const box = (await region.boundingBox())!
    const header = (await heading.boundingBox())!
    expect(header.y).toBeGreaterThanOrEqual(box.y)
    expect(header.y + header.height).toBeLessThanOrEqual(box.y + box.height)
    await expect(region.locator('tbody tr').last()).toBeInViewport()
  })

  test('the scroll regions stay focusable and a sort button shows its focus in the sticky header', async ({ page }) => {
    const region = page.getByRole('region', { name: 'Scrollable conversation list' })
    await region.focus()
    await expect(region).toBeFocused()
    await page.keyboard.press('Tab')
    const sort = region.getByRole('button', { name: 'Start' })
    await expect(sort).toBeFocused()
    expect(await sort.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    await region.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await expect(sort).toBeInViewport()
  })
})

test.describe('busy hour filter', () => {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const busiest = (zone: string) => {
    const { week } = analyze(demoExport(), { timeZone: zone })
    let best = { row: 0, hour: 0, count: 0 }
    week.cells.forEach((counts, row) => counts.forEach((count, hour) => count > best.count && (best = { row, hour, count })))
    return best
  }
  const nameOf = ({ row, hour }: { row: number; hour: number }) => `${DAYS[row]} ${String(hour).padStart(2, '0')}:00`

  async function open(page: import('@playwright/test').Page, zone = 'UTC') {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    await page.getByLabel('Time zone for dates and times').selectOption(zone)
    await expect(page.getByTestId('week-note')).toContainText(`Hours are in ${zone.replaceAll('_', ' ')}.`)
    return page.getByRole('region', { name: 'Your conversations' })
  }
  const cellOf = (page: import('@playwright/test').Page, { row, hour }: { row: number; hour: number }) => page.locator(`[data-cell="${row}-${hour}"]`)
  const hourSum = async (list: import('@playwright/test').Locator) =>
    (await list.locator('tbody tr td:nth-child(4) .bar-value').allInnerTexts()).reduce((sum, text) => sum + Number(text.replaceAll(',', '')), 0)

  test('a mouse click on a busy cell filters the list, and one button removes the filter', async ({ page }) => {
    const list = await open(page)
    const cell = busiest('UTC')
    const { hourCounts } = analyze(demoExport(), { timeZone: 'UTC', cell })
    await cellOf(page, cell).click()

    const chip = page.getByTestId('hour-filter')
    await expect(chip).toContainText(nameOf(cell))
    await expect(cellOf(page, cell)).toHaveAttribute('aria-selected', 'true')
    await expect(list.locator('tbody tr')).toHaveCount(Object.keys(hourCounts!).length)
    await expect(list.getByRole('columnheader', { name: /In that hour/ }).getByRole('button')).toHaveAccessibleName('In that hour (messages you sent in that hour)')
    expect(await hourSum(list)).toBe(cell.count)
    await expect(list.getByRole('heading', { name: 'Your conversations' })).toBeFocused()

    await list.getByRole('button', { name: 'In that hour' }).click()
    const counts = (await list.locator('tbody tr td:nth-child(4) .bar-value').allInnerTexts()).map(Number)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))

    await chip.getByRole('button', { name: 'Clear filter' }).click()
    await expect(chip).toHaveCount(0)
    await expect(list.locator('tbody tr')).toHaveCount(150)
    await expect(list.getByRole('columnheader', { name: /In that hour/ })).toHaveCount(0)
    await expect(cellOf(page, cell)).toBeFocused()
    await expect(cellOf(page, cell)).toHaveAttribute('aria-selected', 'false')
  })

  test('the grid is one tab stop, arrow keys move, Enter filters and the chip returns focus to the cell', async ({ page }) => {
    const list = await open(page)
    const cell = busiest('UTC')
    const grid = page.getByTestId('heatmap')
    await expect(grid.locator('[role="gridcell"][tabindex="0"]')).toHaveCount(1)

    await cellOf(page, { row: 0, hour: 0 }).focus()
    await page.keyboard.press('End')
    await expect(cellOf(page, { row: 0, hour: 23 })).toBeFocused()
    await page.keyboard.press('Home')
    for (let i = 0; i < cell.row; i++) await page.keyboard.press('ArrowDown')
    for (let i = 0; i < cell.hour; i++) await page.keyboard.press('ArrowRight')
    await expect(cellOf(page, cell)).toBeFocused()
    await expect(cellOf(page, cell)).toHaveAccessibleName(`${nameOf(cell)}, ${cell.count} messages, busiest hour`)
    await expect(grid.locator('[role="gridcell"][tabindex="0"]')).toHaveCount(1)
    await page.keyboard.press('Enter')

    await expect(page.getByTestId('hour-filter')).toContainText(nameOf(cell))
    await expect.poll(() => hourSum(list)).toBe(cell.count)
    await expect(list.getByRole('heading', { name: 'Your conversations' })).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Clear filter' })).toBeFocused()
    await page.keyboard.press('Space')
    await expect(page.getByTestId('hour-filter')).toHaveCount(0)
    await expect(cellOf(page, cell)).toBeFocused()

    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    await expect(page.getByTestId('hour-filter')).toBeVisible()
  })

  test('a cell with no messages is reachable and does nothing when chosen', async ({ page }) => {
    await open(page)
    const { week } = analyze(demoExport(), { timeZone: 'UTC' })
    let empty = { row: 0, hour: 0 }
    week.cells.forEach((counts, row) => counts.forEach((count, hour) => count === 0 && (empty = { row, hour })))
    expect(week.cells[empty.row][empty.hour]).toBe(0)
    await cellOf(page, empty).focus()
    await expect(cellOf(page, empty)).toBeFocused()
    await page.keyboard.press('Enter')
    await cellOf(page, empty).click()
    await expect(page.getByTestId('hour-filter')).toHaveCount(0)
  })

  test('changing the time zone keeps the same weekday and hour and recounts it', async ({ page }) => {
    const list = await open(page)
    const cell = busiest('UTC')
    await cellOf(page, cell).click()
    await expect(page.getByTestId('hour-filter')).toContainText(nameOf(cell))

    const zone = 'Pacific/Kiritimati'
    await page.getByLabel('Time zone for dates and times').selectOption(zone)
    await expect(page.getByTestId('week-note')).toContainText('Hours are in Pacific/Kiritimati.')
    const { week, hourCounts } = analyze(demoExport(), { timeZone: zone, cell })
    await expect(page.getByTestId('hour-filter')).toContainText(nameOf(cell))
    await expect(list.locator('tbody tr')).toHaveCount(Object.keys(hourCounts!).length)
    expect(await hourSum(list)).toBe(week.cells[cell.row][cell.hour])
  })

  test('choosing a second hour before the first answer never shows one hour under the other name', async ({ page }) => {
    const list = await open(page)
    const { week } = analyze(demoExport(), { timeZone: 'UTC' })
    const cells = week.cells
      .flatMap((counts, row) => counts.map((count, hour) => ({ row, hour, count })))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count)
    const [first, second] = cells
    const countByName = Object.fromEntries(cells.map((c) => [`${nameOf(c)} to ${String((c.hour + 1) % 24).padStart(2, '0')}:00`, c.count]))

    const samples = await page.evaluate(
      async ([a, b]) => {
        const seen: { name: string; sum: number }[] = []
        const take = () => {
          const name = document.querySelector('[data-testid="hour-filter"] .filter-name')?.textContent
          if (!name) return
          const sum = [...document.querySelectorAll('.conversation-table tbody tr td:nth-child(4) .bar-value')].reduce((s, el) => s + Number(el.textContent!.replaceAll(',', '')), 0)
          seen.push({ name, sum })
        }
        const observer = new MutationObserver(take)
        observer.observe(document.body, { subtree: true, childList: true, characterData: true })
        document.querySelector<HTMLElement>(`[data-cell="${a}"]`)!.click()
        document.querySelector<HTMLElement>(`[data-cell="${b}"]`)!.click()
        await new Promise((resolve) => setTimeout(resolve, 1500))
        observer.disconnect()
        return seen
      },
      [`${first.row}-${first.hour}`, `${second.row}-${second.hour}`],
    )

    expect(samples.length).toBeGreaterThan(0)
    for (const { name, sum } of samples) expect(sum).toBe(countByName[name])
    await expect(page.getByTestId('hour-filter')).toContainText(nameOf(second))
    expect(await hourSum(list)).toBe(second.count)
  })

  test('removing the filter shows every conversation at once', async ({ page }) => {
    const list = await open(page)
    await cellOf(page, busiest('UTC')).click()
    await expect(list.getByRole('columnheader', { name: /In that hour/ })).toBeVisible()

    const shown = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('[data-testid="hour-filter"] button')!.click()
      await Promise.resolve()
      return {
        rows: document.querySelectorAll('.conversation-table tbody tr').length,
        chips: document.querySelectorAll('[data-testid="hour-filter"]').length,
      }
    })
    expect(shown).toEqual({ rows: 150, chips: 0 })
  })

  test('the status line says so when the hour has no conversations in the new time zone', async ({ page }) => {
    await open(page)
    const cell = { row: 0, hour: 5 }
    const zone = 'Pacific/Kiritimati'
    expect(analyze(demoExport(), { timeZone: 'UTC' }).week.cells[cell.row][cell.hour]).toBeGreaterThan(0)
    expect(analyze(demoExport(), { timeZone: zone }).week.cells[cell.row][cell.hour]).toBe(0)
    await cellOf(page, cell).click()
    const status = page.getByTestId('hour-filter').getByRole('status')
    await expect(status).toHaveText('')
    await expect(page.getByTestId('insight-list')).toContainText('during this hour')

    await page.getByLabel('Time zone for dates and times').selectOption(zone)
    await expect(status).toHaveText(`No conversation has messages in ${nameOf(cell)}.`)
  })

  test('the filter chip and the chosen cell do not rely on colour alone', async ({ page }) => {
    await open(page)
    const cell = busiest('UTC')
    await cellOf(page, cell).click()
    expect(await cellOf(page, cell).evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none')
    await expect(page.getByTestId('hour-filter').getByRole('button', { name: 'Clear filter' })).toBeVisible()
  })
})

test('the heatmap shows a tooltip on hover and on keyboard focus', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const cell = page.getByTestId('cell').nth(30)
  await cell.hover()
  const label = await cell.getAttribute('aria-label')
  await expect(page.getByTestId('tip')).toHaveText(label!)
  await page.mouse.move(0, 0)
  await expect(page.getByTestId('tip')).toHaveCount(0)
  await cell.focus()
  await expect(page.getByTestId('tip')).toHaveText(label!)
})

for (const width of [375, 1280]) {
  test(`the result page does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    await expect(page.getByTestId(width <= 640 ? 'week-blocks' : 'heatmap')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}

test('the heatmap tooltip stays on its cell when the grid scrolls or the window resizes', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByTestId('heatmap').evaluate((el) => (el.style.minWidth = '60rem'))
  const cell = page.getByTestId('cell').nth(30)
  await cell.focus()
  const tip = page.getByTestId('tip')
  await expect(tip).toBeVisible()
  const sameColumn = async () => {
    const [t, c] = [(await tip.boundingBox())!, (await cell.boundingBox())!]
    return Math.abs(t.x + t.width / 2 - (c.x + c.width / 2)) < 20 || Math.abs(t.x - c.x - c.width / 2) < 20 || Math.abs(t.x + t.width - (c.x + c.width / 2)) < 20
  }
  await expect.poll(sameColumn).toBe(true)
  await page.locator('.heat .scroll').evaluate((el) => (el.scrollLeft = 80))
  await expect.poll(async () => (await tip.count()) === 0 || (await sameColumn())).toBe(true)
  await page.setViewportSize({ width: 800, height: 800 })
  await expect.poll(async () => (await tip.count()) === 0 || (await sameColumn())).toBe(true)
})

test('the heatmap tooltip can be dismissed with Escape', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const cell = page.getByTestId('cell').nth(30)
  await cell.focus()
  await expect(page.getByTestId('tip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('tip')).toHaveCount(0)
})

test('a hovered partial month keeps its hollow bar', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const partial = page.locator('.timeline-bars .partial').first()
  await partial.hover()
  expect(await partial.locator('.bar').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
})

test('form fields have a visible boundary before they are focused', async ({ page }) => {
  await page.goto('')
  await page.getByText('Open a ZIP file').click()
  expect(await page.getByLabel('Zip password').evaluate((el) => getComputedStyle(el).borderTopWidth)).not.toBe('0px')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  expect(await page.getByLabel('Time zone for dates and times').evaluate((el) => getComputedStyle(el).borderTopWidth)).not.toBe('0px')
})

test('the heatmap tooltip hides while its cell is scrolled out of view and the page never scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 })
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByTestId('heatmap').evaluate((el) => (el.style.minWidth = '60rem'))
  const scroller = page.locator('.heat .scroll')
  await scroller.evaluate((el) => (el.scrollLeft = el.scrollWidth))
  const cell = page.locator('[data-cell="2-23"]')
  await cell.focus()
  await expect(page.getByTestId('tip')).toBeVisible()
  await scroller.evaluate((el) => (el.scrollLeft = 0))
  await expect(page.getByTestId('tip')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('data numerals use the display face with tabular figures', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const open = page.locator('.conversation-table .open').first()
  await expect(open).toBeVisible()
  const style = await open.evaluate((el) => ({ family: getComputedStyle(el).fontFamily, numeric: getComputedStyle(el).fontVariantNumeric }))
  expect(style.family).toContain('Jost')
  expect(style.numeric).toContain('tabular-nums')
})

test('shows one plain sentence above the heatmap, the months, the list and an opened conversation', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('insight-week')).toHaveText(/^(You sent the most messages on \w+s between \d\d:00 and (\d\d:00|midnight)\.|Your busiest hours )/)
  await expect(page.getByTestId('insight-timeline')).toHaveText(/(was your busiest complete month, with [\d,]+ messages?\.|were your busiest complete months, each with|months shared your highest count of)/)
  await expect(page.getByTestId('insight-list')).toHaveText(/^(You sent one message in (\d+%|every one) of your conversations\.|In (half your conversations|\d+% of your conversations|every conversation), you sent [\d,]+ messages or fewer\.)$/)
  await expect(page.getByTestId('insight-detail')).toHaveCount(0)

  await page.getByRole('button', { name: 'Days' }).click()
  await expect(page.getByTestId('insight-timeline')).toHaveText(/busiest complete day|busiest complete days|days shared/)

  await expect(page.locator('.grid .cell.peak')).not.toHaveCount(0)
  await page.locator('.grid .cell.peak').first().click()
  await expect(page.getByTestId('insight-list')).toHaveText(/^You sent [\d,]+ messages? across [\d,]+ conversations? during this hour\.$/)

  await page.locator('.conversation-table .open').first().click()
  await expect(page.getByTestId('insight-detail')).toHaveText(/^(You sent one message in this conversation\.|You sent [\d,]+ messages (in under a minute|over .+)\.|[\d,]+ messages share the same recorded time\.)$/)
})

test('a busiest hour is marked for focus, screen readers and the table', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const peak = page.locator('.grid .cell.peak').first()
  await expect(peak).toHaveAttribute('aria-label', /, busiest hour$/)
  const outline = () => peak.evaluate((el) => { const s = getComputedStyle(el); return `${s.outlineStyle} ${s.outlineOffset}` })
  const resting = await outline()
  await page.keyboard.press('Shift')
  await peak.focus()
  await expect(peak).toBeFocused()
  expect(await outline()).not.toBe(resting)
  await page.getByRole('button', { name: 'Show as a table' }).first().click()
  await expect(page.locator('[data-testid="week-table"] td.peak').first()).toHaveAttribute('aria-description', 'busiest hour')
})

test('the list sentence is announced when it changes', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('insight-list').locator('xpath=..')).toHaveAttribute('aria-live', 'polite')
})
