import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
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
  await expect(page.getByRole('heading', { name: 'Look back at your own nights' })).toBeVisible()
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

  await page.getByRole('gridcell', { name: 'Monday 09:00, 3 messages' }).click()
  await expect(page.getByTestId('hour-filter')).toContainText('Monday 09:00')
  await expect(list.locator('tbody tr')).toHaveCount(2)
  expect(await sizes()).toEqual(['2', '3'])
  expect(await inHour()).toEqual(['1', '2'])

  await picker.selectOption('Europe/Berlin')
  await expect(page.getByTestId('hour-filter')).toContainText('Monday 09:00')
  await expect(page.getByTestId('hour-filter').getByRole('status')).toHaveText('No conversation has messages in Monday 09:00.')
  await expect(list.locator('p.note')).toHaveText('No conversation has messages in Monday 09:00.')
  await expect(list.locator('tbody tr')).toHaveCount(0)

  await page.getByRole('button', { name: 'Show all conversations' }).click()
  await expect(page.getByTestId('hour-filter')).toHaveCount(0)
  await expect(list.locator('tbody tr')).toHaveCount(3)

  await page.getByRole('gridcell', { name: 'Sunday 03:00, 2 messages' }).click()
  await expect(list.locator('tbody tr')).toHaveCount(2)
  expect(await inHour()).toEqual(['1', '1'])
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
