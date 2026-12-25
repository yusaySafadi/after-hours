import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'

// Same layout as a real export: one folder per report, with the JSON inside, plus media and reports the app must ignore.
function writeExport(reports: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'after-hours-'))
  const folder = join(root, 'export')
  for (const [name, text] of Object.entries(reports)) {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, `${name}.json`), text)
  }
  mkdirSync(join(folder, 'media'), { recursive: true })
  writeFileSync(join(folder, 'media', 'made-up.jpg'), 'not a picture')
  return folder
}

const account = JSON.stringify({ testStatus: { hivStatus: 'made-up-status' }, ipAddress: '203.0.113.9' })

async function chooseFolder(page: Page, folder: string) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)
}

test('opens an extracted export folder and shows the same summary as the demo', async ({ page }) => {
  const expected = analyze(demoExport())
  const reports = demoExport()
  const folder = writeExport({
    chat_report: JSON.stringify(reports.chat_report),
    location_report: JSON.stringify(reports.location_report),
    login_report: JSON.stringify(reports.login_report),
    right_now_report: JSON.stringify(reports.right_now_report),
    account_report: account,
  })

  await page.goto('')
  await chooseFolder(page, folder)

  await expect(page.getByRole('heading', { name: 'Your export', exact: true })).toBeAttached()
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await expect(page.getByTestId('total')).toHaveText(expected.totalMessages.toLocaleString('en-GB'))
  await expect(page.getByText('Made-up data', { exact: true })).toHaveCount(0)
  await expect(page.getByText(/no message type in the export/)).toBeVisible()
  await expect(page.getByText('Skipped while reading')).toHaveCount(0)
  await expect(page.getByText(/made-up-status|203\.0\.113/)).toHaveCount(0)

  const coverage = page.getByRole('region', { name: 'What your export covers' })
  await expect(coverage.getByRole('listitem')).toHaveCount(4)
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Right Now report' })).toContainText('Empty')
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Location report' })).toContainText(' to ')

  await page.getByRole('button', { name: 'Clear and close' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  expect(await page.getByTestId('export-folder').inputValue()).toBe('')
})

test('counts a hand-made export into the right weekday and hour cells', async ({ page }) => {
  const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })
  const chat = {
    conversations: [
      { messages: [msg('2024-01-01T09:00:00.000Z'), msg('2024-01-01T09:30:00.000Z'), msg('2024-01-01T23:30:00.000Z')] },
      { messages: [msg('2024-03-31T01:00:00.000Z')] },
    ],
  }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
  await page.getByLabel('Time zone for dates and times').selectOption('UTC')
  const grid = page.getByTestId('heatmap')
  await expect(grid.getByRole('gridcell', { name: 'Monday 09:00, 2 messages' })).toHaveCount(1)
  await expect(grid.getByRole('gridcell', { name: 'Monday 23:00, 1 message' })).toHaveCount(1)
  await expect(grid.getByRole('gridcell', { name: 'Sunday 01:00, 1 message' })).toHaveCount(1)
  await expect(grid.getByRole('gridcell', { name: 'Tuesday 00:00, 0 messages' })).toHaveCount(1)
})

test('filters the list to a hand-made hour with the right counts, and recounts in another zone', async ({ page }) => {
  const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })
  const chat = {
    conversations: [
      { messages: [msg('2024-01-01T09:00:00.000Z'), msg('2024-01-01T09:30:00.000Z'), msg('2024-01-01T23:30:00.000Z')] },
      { messages: [msg('2024-01-01T09:45:00.000Z'), msg('2024-03-31T01:30:00.000Z')] },
      { messages: [msg('2024-03-31T01:30:00.000Z')] },
    ],
  }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
  const picker = page.getByLabel('Time zone for dates and times')
  await picker.selectOption('UTC')
  const list = page.getByRole('region', { name: 'Your conversations' })
  const sizes = () => list.locator('tbody tr td:nth-child(2) .bar-value').allInnerTexts()
  const inHour = () => list.locator('tbody tr td:nth-child(4) .bar-value').allInnerTexts()

  // Sizes 3, 2 and 1, so 3 conversations and 6 messages in all.
  await expect(page.getByTestId('list-summary')).toHaveText('3 conversations · 6 messages sent')

  await page.getByRole('gridcell', { name: 'Monday 09:00, 3 messages' }).click()
  await expect(page.getByTestId('hour-filter')).toContainText('Monday 09:00 to 10:00')
  // The two conversations hold 2 and 1 messages in that hour.
  await expect(page.getByTestId('insight-list')).toHaveText('You sent 3 messages across 2 conversations during this hour.')
  await expect(page.getByTestId('list-summary')).toHaveCount(0)
  await expect(list.locator('tbody tr')).toHaveCount(2)
  expect(await sizes()).toEqual(['2', '3'])
  expect(await inHour()).toEqual(['1', '2'])

  await picker.selectOption('Europe/Berlin')
  await expect(page.getByTestId('hour-filter')).toContainText('Monday 09:00')
  await expect(page.getByTestId('hour-filter').getByRole('status')).toHaveText('No conversation has messages in Monday 09:00.')
  await expect(list.locator('p.note')).toHaveText('No conversation has messages in Monday 09:00.')
  await expect(list.locator('tbody tr')).toHaveCount(0)

  await page.getByRole('button', { name: 'Clear filter' }).click()
  await expect(page.getByTestId('hour-filter')).toHaveCount(0)
  await expect(list.locator('tbody tr')).toHaveCount(3)
  await expect(page.getByTestId('list-summary')).toHaveText('3 conversations · 6 messages sent')

  await page.getByRole('gridcell', { name: 'Sunday 03:00, 2 messages' }).click()
  await expect(list.locator('tbody tr')).toHaveCount(2)
  expect(await inHour()).toEqual(['1', '1'])
})

test('an open conversation stays open when a zone change empties the hour filter', async ({ page }) => {
  const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })
  const chat = { conversations: [{ messages: [msg('2024-01-01T09:00:00.000Z'), msg('2024-01-01T09:30:00.000Z')] }] }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
  const picker = page.getByLabel('Time zone for dates and times')
  await picker.selectOption('UTC')
  const list = page.getByRole('region', { name: 'Your conversations' })
  const detail = page.getByTestId('conversation-detail')

  await page.getByRole('gridcell', { name: 'Monday 09:00, 2 messages' }).click()
  await list.locator('button.open').click()
  await expect(detail.getByRole('button', { name: 'Close conversation' })).toBeVisible()

  await picker.selectOption('Europe/Berlin')
  await expect(page.getByTestId('hour-filter').getByRole('status')).toHaveText('No conversation has messages in Monday 09:00.')
  await expect(list.locator('tbody tr')).toHaveCount(0)
  await expect(detail.getByRole('button', { name: 'Close conversation' })).toBeVisible()

  await detail.getByRole('button', { name: 'Close conversation' }).click()
  await expect(detail).toHaveCount(0)
  await expect(page.locator('#conversations-title')).toBeFocused()
})

test('says there are no conversations when every conversation is empty', async ({ page }) => {
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify({ conversations: [{ messages: [] }, { messages: [] }] }) }))
  const list = page.getByRole('region', { name: 'Your conversations' })
  await expect(list.getByText('There are no conversations in this export.')).toBeVisible()
  await expect(list.locator('tbody tr')).toHaveCount(0)
  await expect(page.getByText(/in 0 conversations/)).toBeVisible()
})

test('names what was expected when the folder has no chat report', async ({ page }) => {
  await page.goto('')
  await chooseFolder(page, writeExport({ account_report: account }))
  await expect(page.getByRole('alert')).toContainText('chat_report.json')
  await expect(page.getByRole('alert')).toContainText('expects a file named')
  await page.getByRole('button', { name: 'Back to the start' }).click()
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
})

test('names a chat report that is not valid JSON without showing any of it', async ({ page }) => {
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: '{"conversations": [ planted-secret' }))
  await expect(page.getByRole('alert')).toContainText('chat_report.json is not valid JSON')
  await expect(page.getByText('planted-secret')).toHaveCount(0)
})

test('lists what was skipped in a partly broken chat report', async ({ page }) => {
  const broken = { conversations: [{ messages: [{ time: 'nonsense' }, { time: '2024-01-01T00:00:00Z', type: 'Text', body: { text: 'a' } }] }, 5] }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(broken) }))
  await expect(page.getByTestId('total')).toHaveText('1')
  await expect(page.getByRole('heading', { name: 'Skipped while reading' })).toBeVisible()
  await expect(page.locator('.problems').getByRole('listitem')).toHaveCount(2)
})

test('shows a missing, a broken and a planted-with-secrets report without any of their values', async ({ page }) => {
  const sensitive = JSON.stringify({
    locations: [{ timestampUTC: '2024-02-01T08:00:00.000Z', location: { lat: 48.123456789, city: 'Planted City' }, ipAddress: '203.0.113.9' }],
  })
  await page.goto('')
  await chooseFolder(
    page,
    writeExport({ chat_report: JSON.stringify(demoExport().chat_report), location_report: sensitive, login_report: '{ planted-secret' }),
  )
  const coverage = page.getByRole('region', { name: 'What your export covers' })
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Location report' })).toContainText('Only 1 February 2024')
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Login report' })).toContainText('Could not be read')
  await expect(coverage.getByRole('listitem').filter({ hasText: 'Right Now report' })).toContainText('Not in this export')
  await expect(page.locator('.problems').getByRole('listitem')).toHaveCount(1)
  await expect(page.getByText(/planted|Planted|48\.1234|203\.0\.113/)).toHaveCount(0)
})

test('makes no request to another origin while importing a folder', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== origin) foreign.push(url)
  })
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(demoExport().chat_report) }))
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(foreign).toEqual([])
})

test('months outside the chat report are marked unknown, not zero', async ({ page }) => {
  const chat = {
    conversations: [
      {
        messages: [
          { time: '2025-02-10T12:00:00Z', type: 'Text', body: { text: 'a' } },
          { time: '2025-04-20T12:00:00Z', type: 'Text', body: { text: 'b' } },
        ],
      },
    ],
  }
  const login = { loginActivity: [{ timestamp: '2024-12-05 08:00:00.000' }, { timestamp: '2025-06-05 08:00:00.000' }] }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat), login_report: JSON.stringify(login) }))
  const months = page.getByRole('region', { name: 'Your months' })
  const items = months.getByTestId('month')
  await expect(items).toHaveCount(7)
  const text = (i: number) => items.nth(i).locator('.sr-only')
  await expect(text(0)).toHaveText('December 2024: outside the chat report, unknown')
  await expect(text(1)).toHaveText('January 2025: outside the chat report, unknown')
  await expect(text(2)).toHaveText('February 2025: 1 message, partial month')
  await expect(text(3)).toHaveText('March 2025: 0 messages, whole month in the export')
  await expect(text(4)).toHaveText('April 2025: 1 message, partial month')
  await expect(text(6)).toHaveText('June 2025: outside the chat report, unknown')
  await expect(items.nth(0)).toHaveClass(/outside/)
  await expect(items.nth(3)).not.toHaveClass(/outside/)
  await expect(items.nth(0).locator('.hatch')).toHaveCount(1)
  await expect(items.nth(3).locator('.hatch')).toHaveCount(0)

  await months.getByRole('button', { name: 'Show as a table' }).click()
  const rows = months.getByRole('table').locator('tbody tr')
  await expect(rows.nth(0)).toContainText('Unknown')
  await expect(rows.nth(3)).toContainText('0')
  await expect(rows.nth(3)).not.toContainText('Unknown')
})

test('zooms the timeline to weeks and days by keyboard, with partial weeks and unknown periods marked', async ({ page }) => {
  const chat = {
    conversations: [
      {
        messages: [
          { time: '2025-02-12T12:00:00Z', type: 'Text', body: { text: 'a' } },
          { time: '2025-04-18T12:00:00Z', type: 'Text', body: { text: 'b' } },
        ],
      },
    ],
  }
  const login = { loginActivity: [{ timestamp: '2024-12-05 08:00:00.000' }, { timestamp: '2025-06-05 08:00:00.000' }] }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat), login_report: JSON.stringify(login) }))
  await page.getByLabel('Time zone for dates and times').selectOption('UTC')
  const section = page.locator('section.timeline')
  const zoom = section.getByRole('group', { name: 'Zoom the timeline' })
  await expect(zoom.getByRole('button', { name: 'Months' })).toHaveAttribute('aria-pressed', 'true')

  await zoom.getByRole('button', { name: 'Days' }).focus()
  await page.keyboard.press('Enter')
  await expect(section.getByRole('heading', { name: 'Your days' })).toBeVisible()
  await expect(zoom.getByRole('button', { name: 'Days' })).toBeFocused()
  const days = section.getByTestId('day').locator('.sr-only')
  await expect(days).toHaveCount(183)
  await expect(days.nth(0)).toHaveText('5 December 2024: outside the chat report, unknown')
  await expect(days.nth(68)).toHaveText('11 February 2025: outside the chat report, unknown')
  await expect(days.nth(69)).toHaveText('12 February 2025: 1 message, in the export')
  await expect(days.nth(70)).toHaveText('13 February 2025: 0 messages, in the export')
  await expect(section.getByRole('list', { name: 'Day marks' }).getByRole('listitem')).toHaveCount(2)

  await page.keyboard.press('Tab')
  await expect(zoom.getByRole('button', { name: 'Weeks' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(section.getByRole('heading', { name: 'Your weeks' })).toBeVisible()
  const weeks = section.getByTestId('week').locator('.sr-only')
  await expect(weeks).toHaveCount(27)
  await expect(weeks.nth(0)).toHaveText('Week of 2 December 2024: outside the chat report, unknown')
  await expect(weeks.nth(9)).toHaveText('Week of 3 February 2025: outside the chat report, unknown')
  await expect(weeks.nth(10)).toHaveText('Week of 10 February 2025: 1 message, partial week')
  await expect(weeks.nth(11)).toHaveText('Week of 17 February 2025: 0 messages, whole week in the export')
  await expect(weeks.nth(19)).toHaveText('Week of 14 April 2025: 1 message, partial week')
  await expect(section.getByTestId('week').nth(10)).toHaveClass(/partial/)

  await section.getByRole('button', { name: 'Show as a table' }).click()
  const table = section.getByRole('table', { name: 'Messages sent in each week' })
  await expect(table.locator('tbody tr')).toHaveCount(27)
  await expect(table.getByRole('columnheader').first()).toHaveText('Week starting')
  const counts = await table.locator('tbody tr td:nth-child(2)').allInnerTexts()
  expect(counts.filter((text) => text !== 'Unknown').reduce((sum, text) => sum + Number(text), 0)).toBe(2)
})

test('moves messages across month edges when the viewing time zone changes', async ({ page }) => {
  const chat = {
    conversations: [
      {
        messages: [
          { time: '2025-03-31T23:30:00Z', type: 'Text', body: { text: 'a' } },
          { time: '2025-04-15T12:00:00Z', type: 'Text', body: { text: 'b' } },
          { time: '2025-05-31T12:00:00Z', type: 'Text', body: { text: 'c' } },
        ],
      },
    ],
  }
  await page.goto('')
  await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
  const picker = page.getByLabel('Time zone for dates and times')
  const items = page.getByRole('region', { name: 'Your months' }).getByTestId('month').locator('.sr-only')

  await picker.selectOption('UTC')
  await expect(items).toHaveText(['March 2025: 1 message, partial month', 'April 2025: 1 message, whole month in the export', 'May 2025: 1 message, whole month in the export'])

  await picker.selectOption('Pacific/Kiritimati')
  await expect(items).toHaveText(['April 2025: 2 messages, whole month in the export', 'May 2025: 0 messages, whole month in the export', 'June 2025: 1 message, partial month'])
})

test.describe('opening a conversation', () => {
  const msg = (time: string, type: string | null) => ({ time, type, body: type === null ? null : { text: 'made-up-secret-words' } })
  // The same hand-worked conversation as src/core/detail.test.ts: 7 messages, span 33 h 30 min, longest quiet gap 23 h 5 min.
  const chat = {
    conversations: [
      { messages: [msg('2024-01-10T12:00:00.000Z', 'Text')] },
      {
        messages: [
          msg('2024-03-31T09:45:00.000Z', 'Image'),
          msg('2024-04-01T09:00:00.000Z', 'Location'),
          msg('2024-03-30T23:30:00.000Z', 'Text'),
          msg('2024-03-31T09:50:00.000Z', null),
          msg('2024-03-31T01:30:00.000Z', 'Album'),
          msg('2024-03-31T09:55:00.000Z', 'SomethingNew'),
          msg('2024-03-31T00:00:00.000Z', 'Text'),
        ],
      },
    ],
  }

  async function openIt(page: Page) {
    await page.goto('')
    await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
    await page.getByLabel('Time zone for dates and times').selectOption('UTC')
    const list = page.getByRole('region', { name: 'Your conversations' })
    await list.getByRole('button', { name: '30 Mar 2024 · 23:30' }).click()
    return list.getByTestId('conversation-detail')
  }

  test('shows the hand-worked facts and the messages in order, with no message text', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    const detail = await openIt(page)
    await expect(detail.getByRole('heading', { name: '30 March 2024, 23:30' })).toBeFocused()
    const fact = (name: string) => detail.locator('dt', { hasText: name }).locator('+ dd')
    await expect(detail.getByRole('heading', { name: 'Facts' })).toHaveCount(0)
    await expect(detail.locator('dt', { hasText: 'First message' })).toHaveCount(0)
    await expect(detail.locator('.warning')).toHaveCount(0)
    await expect(detail.locator('p.note').filter({ hasText: 'It may have been a reply' })).toHaveCount(0)
    await expect(detail.locator('details.method')).toContainText('It may have been a reply')
    await expect(fact('Messages')).toHaveText('7 messages')
    await expect(fact('Span')).toHaveText('1 day 9 h')
    await expect(fact('Longest gap')).toHaveText('23 h 5 min')
    await expect(detail.getByTestId('categories')).toHaveText('Text (2) · Albums (1) · Photos and video (1) · Location (1) · Other (2)')
    const items = detail.locator('.message-timeline li.msg')
    await expect(items).toHaveCount(7)
    await expect(items.first()).toHaveText('Text23:30')
    await expect(items.last()).toHaveText('Location09:00')
    await expect(items.nth(4)).toContainText('Other')
    await expect(detail.locator('.message-timeline li.day')).toHaveText(['30 March 2024', '31 March 2024', '1 April 2024'])
    await expect(detail.getByRole('region', { name: 'Scrollable message timeline' }).getByRole('listitem')).toHaveCount(7)
    await expect(page.getByText('made-up-secret-words')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '30 Mar 2024 · 23:30' })).toHaveAttribute('aria-current', 'true')
  })

  test('says there is no quiet gap in a one-message conversation', async ({ page }) => {
    const detail = await openIt(page)
    await page.getByRole('button', { name: '10 Jan 2024 · 12:00' }).click()
    await expect(detail.getByRole('heading', { name: '10 January 2024, 12:00' })).toBeFocused()
    await expect(detail.locator('dt', { hasText: 'Longest gap' }).locator('+ dd')).toHaveText('None, there is only one message')
    await expect(detail.locator('dt', { hasText: 'Messages' }).locator('+ dd')).toHaveText('1 message')
    await expect(detail.locator('li.day')).toHaveCount(0)
    await expect(detail.locator('.warning')).toContainText('May have started earlier')
    const order = await detail.evaluate((el) => ['h3', '.warning', '[data-testid="insight-detail"]', 'dl.facts', '[data-testid="categories"]'].map((selector) => el.querySelector(selector)!.getBoundingClientRect().top))
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  test('works from the keyboard and returns focus to the row when closed', async ({ page }) => {
    await page.goto('')
    await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
    await page.getByLabel('Time zone for dates and times').selectOption('UTC')
    const row = page.getByRole('button', { name: /30 Mar 2024/ })
    await row.focus()
    await page.keyboard.press('Enter')
    const detail = page.getByTestId('conversation-detail')
    await expect(detail.getByRole('heading', { level: 3 })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(detail.getByRole('button', { name: 'How the first message is worked out' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(detail.getByRole('button', { name: 'Close conversation' })).toBeFocused()
    for (const name of ['the conversation size', 'the conversation span', 'the longest quiet gap']) {
      await page.keyboard.press('Tab')
      await expect(detail.getByRole('button', { name: `How ${name} is worked out` })).toBeFocused()
    }
    await page.keyboard.press('Tab')
    await expect(detail.locator('summary')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(detail.getByRole('checkbox', { name: 'Show text' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(detail.getByRole('region', { name: 'Scrollable message timeline' })).toBeFocused()
    await detail.getByRole('button', { name: 'Close conversation' }).focus()
    await page.keyboard.press('Space')
    await expect(row).toBeFocused()
    await expect(detail.getByRole('heading', { level: 3 })).toHaveCount(0)
  })

  test('shows the messages in the new time zone without reading the export again', async ({ page }) => {
    const detail = await openIt(page)
    await page.getByLabel('Time zone for dates and times').selectOption('Europe/Berlin')
    const items = detail.locator('.message-timeline li.msg .when')
    await expect(items).toHaveText(['00:30', '01:00', '03:30', '11:45', '11:50', '11:55', '11:00'])
    await expect(detail.locator('.message-timeline li.day')).toHaveText(['31 March 2024', '1 April 2024'])
    await expect(detail.getByRole('heading', { level: 3 })).toHaveText('31 March 2024, 00:30')
    await expect(detail.locator('dt', { hasText: 'Longest gap' }).locator('+ dd')).toHaveText('23 h 5 min')
  })

  test('is shown below the list on a narrow screen and keeps the page from scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const detail = await openIt(page)
    await expect(detail).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
})

test.describe('showing a conversation text', () => {
  const msg = (time: string, text: string) => ({ time, type: 'Text', body: { text } })
  const chat = {
    conversations: [
      { messages: [msg('2024-03-30T23:30:00.000Z', 'first made-up words, call 0151 234 5678'), msg('2024-03-31T00:30:00.000Z', 'mail made.up@example.invalid or @made_up_name')] },
      { messages: [msg('2024-05-01T10:00:00.000Z', 'other made-up words'), msg('2024-05-01T10:05:00.000Z', `${'y'.repeat(400)}`)] },
      { messages: [{ time: '2024-06-01T10:00:00.000Z', type: 'Image', body: { file: 'made-up.jpg' } }] },
    ],
  }

  async function openFirst(page: Page) {
    await page.goto('')
    await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
    await page.getByLabel('Time zone for dates and times').selectOption('UTC')
    const list = page.getByRole('region', { name: 'Your conversations' })
    await list.getByRole('button', { name: '30 Mar 2024 · 23:30' }).click()
    return page.getByTestId('conversation-detail')
  }

  test('is hidden until switched on, and contact details stay masked', async ({ page }) => {
    const detail = await openFirst(page)
    const toggle = detail.getByRole('checkbox', { name: 'Show text' })
    await expect(toggle).not.toBeChecked()
    await expect(page.getByText('made-up words')).toHaveCount(0)

    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).toBeChecked()
    const items = detail.locator('.message-timeline li .words')
    await expect(items).toHaveText(['first made-up words, call [hidden number]', 'mail [hidden email] or [hidden handle]'])
    await expect(page.getByText(/0151|example\.invalid|made_up_name/)).toHaveCount(0)

    await page.keyboard.press('Space')
    await expect(detail.locator('.words')).toHaveCount(0)
    await expect(page.getByText('made-up words')).toHaveCount(0)
  })

  test('on a phone the shown text survives a visit to the Methods page and Back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const detail = await openFirst(page)
    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    await expect(detail.locator('.words')).toHaveCount(2)
    await page.locator('footer').getByRole('link', { name: 'How every number is counted' }).click()
    await expect(page.getByRole('heading', { name: 'How every number in After Hours is counted' })).toBeVisible()
    await page.goBack()
    await expect(detail.locator('.words')).toHaveText(['first made-up words, call [hidden number]', 'mail [hidden email] or [hidden handle]'])
    await expect(detail.getByRole('checkbox', { name: 'Show text' })).toBeChecked()
  })

  test('switches off when leaving the conversation, by closing it or opening another', async ({ page }) => {
    const detail = await openFirst(page)
    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    await expect(detail.locator('.words')).toHaveCount(2)

    await detail.getByRole('button', { name: 'Close conversation' }).click()
    await page.getByRole('button', { name: '30 Mar 2024 · 23:30' }).click()
    await expect(detail.getByRole('checkbox', { name: 'Show text' })).not.toBeChecked()
    await expect(page.getByText('made-up words')).toHaveCount(0)

    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    await expect(detail.locator('.words')).toHaveCount(2)
    await page.getByRole('button', { name: '1 May 2024 · 10:00' }).click()
    await expect(detail.getByRole('checkbox', { name: 'Show text' })).not.toBeChecked()
    await expect(page.getByText(/made-up words/)).toHaveCount(0)
  })

  test('cuts a long message and says how long it was', async ({ page }) => {
    const detail = await openFirst(page)
    await page.getByRole('button', { name: '1 May 2024 · 10:00' }).click()
    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    const long = detail.locator('.message-timeline li .words').nth(1)
    await expect(long).toContainText('This message is 400 characters long. The preview stops after 280 characters')
    expect((await long.innerText()).startsWith('y'.repeat(280))).toBe(true)
  })

  test('leaves no text on the page after Clear and close, and a fresh import starts hidden', async ({ page }) => {
    const detail = await openFirst(page)
    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    await expect(detail.locator('.words')).toHaveCount(2)
    await page.getByRole('button', { name: 'Clear and close' }).click()
    await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
    await expect(page.getByText('made-up words')).toHaveCount(0)
    await expect(page.getByText(/hidden number/)).toHaveCount(0)

    await chooseFolder(page, writeExport({ chat_report: JSON.stringify(chat) }))
    await page.getByLabel('Time zone for dates and times').selectOption('UTC')
    await page.getByRole('region', { name: 'Your conversations' }).getByRole('button', { name: '30 Mar 2024 · 23:30' }).click()
    const again = page.getByTestId('conversation-detail')
    await expect(again.getByRole('checkbox', { name: 'Show text' })).not.toBeChecked()
    await expect(again.locator('.words')).toHaveCount(0)
    await expect(again.getByRole('status')).toHaveCount(0)
    await expect(page.getByText('made-up words')).toHaveCount(0)
  })

  test('says so when a conversation has no text, instead of waiting forever', async ({ page }) => {
    await openFirst(page)
    await page.getByRole('button', { name: '1 Jun 2024 · 10:00' }).click()
    const detail = page.getByTestId('conversation-detail')
    await detail.getByRole('checkbox', { name: 'Show text' }).check()
    await expect(detail.getByRole('status')).toHaveText('No text to show in this conversation.')
  })

  test('ties the masking note to the checkbox', async ({ page }) => {
    const detail = await openFirst(page)
    await expect(detail.getByRole('checkbox', { name: 'Show text' })).toHaveAccessibleDescription(/best guess/)
  })
})
