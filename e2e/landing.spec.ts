import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { test as plain } from '@playwright/test'
import { expect, test } from './fixtures'
import { demoExport } from '../src/core/demo'

test.use({ timezoneId: 'UTC' })

// Hand-worked for the seeded demo export (DEMO_SEED), in UTC, counting each message by its own date from the raw reports:
// the export runs from Monday 6 March 2023 (first message) to Monday 7 December 2026 (last message, a partial week).
// A week belongs to the year of its Monday, so 2023 has 52 slots (Mondays 2 January to 25 December), 2024 has 53
// (1 January to 30 December), 2025 has 52 (6 January to 29 December) and 2026 has 52 (5 January to 28 December).
const YEARS = [2023, 2024, 2025, 2026]
const YEAR = 2024
const SLOTS = 53
// The busiest complete week of each year, with its messages (every one of them sent at night).
const BUSIEST = {
  2023: { week: '21 August 2023', messages: '33' },
  2024: { week: '3 June 2024', messages: '35' },
  2025: { week: '11 August 2025', messages: '34' },
  2026: { week: '12 January 2026', messages: '25' },
}
// 3 June 2024 is the 23rd Monday of 2024 (22 weeks after 1 January), and 27 May 2024 before it has 21 messages.
const BUSIEST_INDEX = 22
const WEEK_BEFORE = { week: '27 May 2024', messages: '21' }
// 1 January 2024 + 5 weeks is 5 February, and + 39 weeks is 30 September (1 message), the weeks under 10% and 75% of the width.
const AT_TENTH = '5 February 2024'
const AT_THREE_QUARTERS = '30 September 2024'
// 0.6 of 53 slots is slot 31.8, so slot 31 and aria-valuenow 32.
const AT_SIXTIETH = 32
// 2 January 2023 is before the first message, so it is an empty lot. 6 January 2025 starts 2025.
const FIRST_SLOT_OF = { 2023: '2 January 2023', 2025: '6 January 2025' }
// The partial week (6 messages) is the 49th Monday of 2026, and the week after it is in the timeline but outside the chat report.
const PARTIAL = { week: '7 December 2026', messages: '6', index: 48 }
const OUTSIDE = { week: '14 December 2026', index: 49 }

const slider = (page: Page) => page.getByRole('slider')
const readout = (page: Page) => page.getByTestId('skyline-readout')
const yearButton = (page: Page, y: number) => page.getByRole('group', { name: 'Year' }).getByRole('button', { name: String(y), exact: true })

async function walkTo(page: Page, year: number, index: number) {
  await page.goto('')
  await yearButton(page, year).click()
  await slider(page).focus()
  await page.keyboard.press('Home')
  for (let step = 0; step < index; step++) await page.keyboard.press('ArrowRight')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(index + 1))
}

const selectPartialWeek = (page: Page) => walkTo(page, 2026, PARTIAL.index)

// The skyline sits below the actions, so it is scrolled into view before the mouse or a finger goes to it.
async function visibleBox(page: Page) {
  await slider(page).scrollIntoViewIfNeeded()
  return slider(page).boundingBox()
}

async function clickAt(page: Page, share: number) {
  const box = (await visibleBox(page))!
  await page.mouse.click(box.x + box.width * share, box.y + box.height * 0.5)
}

test('the landing page shows the skyline of the made-up data under the chosen headline', async ({ page }) => {
  await page.goto('')
  await expect(page.getByRole('heading', { level: 1, name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await expect(page.getByText('Not affiliated with Grindr')).toBeVisible()
  await expect(page.getByText('Processed locally. Nothing uploaded or stored.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore the demo' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'How privacy works' })).toBeVisible()
  await expect(page.getByText('Open a ZIP file')).toBeVisible()

  await expect(page.getByRole('region', { name: 'Every week of the made-up export as a building' }).getByText('Demo data', { exact: true })).toBeVisible()
  await expect(slider(page)).toHaveAttribute('aria-valuemax', String(SLOTS))
  await expect(page.getByTestId('skyline-building')).toHaveCount(SLOTS)
  await expect(page.getByTestId('skyline-moon')).toHaveCount(1)
  // 35 night messages at one window per 3 or fewer is ceil(35 / 3) = 12 windows. The shared scale of 3 is set by the tightest building.
  await expect(readout(page)).toContainText('The week of 3 June 2024 was the busiest complete week of 2024, with 35 messages.')
  await expect(readout(page)).toContainText('Across 2 conversations that week. 35 sent at night (18:00 to 06:00). 12 lit windows, one for every 3 night messages or fewer.')
})

test('the import details are folded, and the privacy line and disclaimer stay visible', async ({ page }) => {
  await page.goto('')
  const details = page.locator('details.zipform')
  await expect(details).not.toHaveJSProperty('open', true)
  await expect(page.getByText('Choose the folder you extracted from your Grindr export.')).toBeHidden()
  await expect(page.getByLabel('Zip password')).toBeHidden()
  await expect(page.getByText('Processed locally. Nothing uploaded or stored.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'How privacy works' })).toBeVisible()
  await expect(page.getByText('Not affiliated with Grindr')).toBeVisible()

  await page.getByText('Open a ZIP file').click()
  await expect(page.getByText('Choose the folder you extracted from your Grindr export.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Choose the zip' })).toBeVisible()
  await expect(page.getByLabel('Zip password')).toBeVisible()
})

test('every year of the export has a switcher button, and the busiest year is chosen on load', async ({ page }) => {
  await page.goto('')
  const group = page.getByRole('group', { name: 'Year' })
  await expect(group.getByRole('button')).toHaveText(YEARS.map(String))
  for (const y of YEARS) await expect(yearButton(page, y)).toHaveAttribute('aria-pressed', String(y === YEAR))
})

test('switching year shows that year only, with its own moon and its own busiest week', async ({ page }) => {
  await page.goto('')
  await yearButton(page, 2023).click()
  await expect(yearButton(page, 2023)).toHaveAttribute('aria-pressed', 'true')
  await expect(yearButton(page, YEAR)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('skyline-building')).toHaveCount(52)
  await expect(slider(page)).toHaveAttribute('aria-valuemax', '52')
  await expect(page.getByTestId('skyline-moon')).toHaveCount(1)
  await expect(readout(page)).toContainText(`The week of ${BUSIEST[2023].week} was the busiest complete week of 2023, with ${BUSIEST[2023].messages} messages.`)

  await yearButton(page, 2025).click()
  await expect(readout(page)).toContainText(`The week of ${BUSIEST[2025].week} was the busiest complete week of 2025, with ${BUSIEST[2025].messages} messages.`)
  await yearButton(page, 2026).click()
  await expect(readout(page)).toContainText(`The week of ${BUSIEST[2026].week} was the busiest complete week of 2026, with ${BUSIEST[2026].messages} messages.`)
})

test('weeks the export does not reach are empty lots that say so, never zero', async ({ page }) => {
  await page.goto('')
  await yearButton(page, 2023).click()
  await slider(page).focus()
  await page.keyboard.press('Home')
  await expect(readout(page)).toContainText(`Week of ${FIRST_SLOT_OF[2023]}: not in your export.`)
  await expect(readout(page)).not.toContainText(/\b0 messages|no messages/)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /not in your export/)
})

test('an empty lot is drawn as a dashed outline, apart from a building', async ({ page }) => {
  await page.goto('')
  await yearButton(page, 2023).click()
  const style = (selector: string) =>
    page.locator(selector).first().evaluate((node) => {
      const css = getComputedStyle(node)
      return { fill: css.fill, dash: css.strokeDasharray, height: node.getBoundingClientRect().height }
    })
  const lot = await style('.skyline .building.outside rect')
  const building = await style('.skyline .building.full rect')
  expect(lot.fill).toBe('none')
  expect(lot.dash).not.toBe('none')
  expect(lot.height).toBeGreaterThan(5)
  expect(building.fill).not.toBe('none')
  expect(building.dash).toBe('none')
})

test('arrow keys carry on into the next and the previous year, and Escape returns to the busiest week of the year shown', async ({ page }) => {
  await page.goto('')
  await yearButton(page, 2024).click()
  await slider(page).focus()
  await page.keyboard.press('End')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(SLOTS))
  await page.keyboard.press('ArrowRight')
  await expect(yearButton(page, 2025)).toHaveAttribute('aria-pressed', 'true')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '1')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', new RegExp(`^Week of ${FIRST_SLOT_OF[2025]}, `))

  await page.keyboard.press('ArrowLeft')
  await expect(yearButton(page, 2024)).toHaveAttribute('aria-pressed', 'true')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(SLOTS))

  await page.keyboard.press('Home')
  await page.keyboard.press('Escape')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX + 1))
  await expect(readout(page)).toContainText('was the busiest complete week of 2024')
})

test('the table follows the selected year', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Show as a table' }).click()
  await yearButton(page, 2023).click()
  const table = page.getByTestId('skyline-table')
  await expect(table.locator('tbody tr')).toHaveCount(52)
  await expect(table.locator('tbody tr').first().getByRole('rowheader')).toHaveText(FIRST_SLOT_OF[2023])
})

test('the skyline is counted in a worker, not on the page thread', async ({ page }) => {
  const started = page.waitForEvent('worker')
  await page.goto('')
  await started
  await expect(slider(page)).toBeVisible()
})

test('the landing page stays usable when the preview worker cannot start', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = function () {
      throw new Error('workers are off')
    } as unknown as typeof Worker
  })
  await page.goto('')
  await expect(page.getByRole('heading', { level: 1, name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
  await expect(page.getByText('The skyline preview is not available in this browser.')).toBeVisible()
  await expect(slider(page)).toHaveCount(0)
})

test('after Explore this week by keyboard, focus is on the timeline heading', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore this week' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.timeline-bars li[aria-current="true"]')).toHaveCount(1)
  await expect(page.locator('#timeline-title')).toBeFocused()
  await expect(page.locator('.timeline-bars li[aria-current="true"]')).toBeInViewport()
})

test('buildings, lit windows and the chosen week each stand out by at least 3 to 1', async ({ page }) => {
  await page.goto('')
  await yearButton(page, 2026).click()
  await expect(slider(page)).toBeVisible()
  const ratios = await page.evaluate(() => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => (value.startsWith('color(') ? Number(n) * 255 : Number(n)))
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number[], b: number[]) => {
      const [high, low] = [light(a), light(b)].sort((x, y) => y - x)
      return (high + 0.05) / (low + 0.05)
    }
    const style = (selector: string) => getComputedStyle(document.querySelector(selector)!)
    const panel = parse(style('.skyline-chart').backgroundColor)
    const building = parse(style('.skyline .building:not(.partial) rect').fill)
    const windows = parse(style('.skyline .windows').fill)
    const marker = style('.skyline .cursor')
    const opacity = Number(marker.fillOpacity)
    const markerColour = parse(marker.fill).map((channel, i) => channel * opacity + panel[i] * (1 - opacity))
    const partial = style('.skyline .building.partial rect')
    const partialOutline = ratio(parse(partial.stroke), panel)
    return { building: ratio(building, panel), windows: ratio(windows, building), marker: ratio(markerColour, panel), partial: partialOutline, partialFill: partial.fill }
  })
  expect(ratios.building).toBeGreaterThanOrEqual(3)
  expect(ratios.partial).toBeGreaterThanOrEqual(3)
  expect(ratios.partialFill).toBe('none')
  expect(ratios.windows).toBeGreaterThanOrEqual(4)
  expect(ratios.marker).toBeGreaterThanOrEqual(3)
})

test('lit windows are the full-strength moon colour, the brightest token', async ({ page }) => {
  await page.goto('')
  await expect(slider(page)).toBeVisible()
  const { windows, moon, opacity } = await page.evaluate(() => {
    const windows = getComputedStyle(document.querySelector('.skyline .windows')!)
    return { windows: windows.fill, opacity: windows.fillOpacity, moon: getComputedStyle(document.documentElement).getPropertyValue('--moon').trim() }
  })
  expect(opacity).toBe('1')
  const channels = (value: string) => (value.startsWith('#') ? [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) : (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number))
  expect(channels(windows)).toEqual(channels(moon))
})

test('a selected partial week keeps an outline that stands out from both the marker and the chart by at least 3 to 1', async ({ page }) => {
  await selectPartialWeek(page)
  const result = await page.evaluate(() => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => (value.startsWith('color(') ? Number(n) * 255 : Number(n)))
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number[], b: number[]) => {
      const [high, low] = [light(a), light(b)].sort((x, y) => y - x)
      return (high + 0.05) / (low + 0.05)
    }
    const style = (selector: string) => getComputedStyle(document.querySelector(selector)!)
    const panel = parse(style('.skyline-chart').backgroundColor)
    const marker = style('.skyline .cursor')
    const opacity = Number(marker.fillOpacity)
    const markerColour = parse(marker.fill).map((channel, i) => channel * opacity + panel[i] * (1 - opacity))
    const chosen = style('.skyline .building.partial.selected rect')
    const outline = parse(chosen.stroke)
    return { fill: chosen.fill, width: parseFloat(chosen.strokeWidth), onMarker: ratio(outline, markerColour), onChart: ratio(outline, panel), markerOnChart: ratio(markerColour, panel) }
  })
  expect(result.fill).toBe('none')
  expect(result.width).toBeGreaterThanOrEqual(1)
  expect(result.onMarker).toBeGreaterThanOrEqual(3)
  expect(result.onChart).toBeGreaterThanOrEqual(3)
  expect(result.markerOnChart).toBeGreaterThanOrEqual(3)
})

test('the skyline asks for nothing beyond the page itself', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (['fetch', 'xhr', 'websocket', 'eventsource'].includes(request.resourceType())) requests.push(request.url())
  })
  await page.goto('')
  await expect(slider(page)).toBeVisible()
  expect(requests).toEqual([])
})

test('arrow keys move one week at a time and Escape returns to the busiest', async ({ page }) => {
  await page.goto('')
  await slider(page).focus()
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX + 1))

  await page.keyboard.press('ArrowLeft')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX))
  await expect(readout(page)).toContainText(`Week of ${WEEK_BEFORE.week}: ${WEEK_BEFORE.messages} message`)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', new RegExp(`^Week of ${WEEK_BEFORE.week}, `))

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX + 2))

  await page.keyboard.press('Home')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('End')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(SLOTS))

  await page.keyboard.press('Escape')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX + 1))
  await expect(readout(page)).toContainText('was the busiest complete week')
})

test('a partial week at the edge is drawn but never named the busiest', async ({ page }) => {
  await selectPartialWeek(page)
  await expect(readout(page)).toContainText(`Week of ${PARTIAL.week}: ${PARTIAL.messages} messages`)
  await expect(readout(page)).toContainText('Partial week')
  await expect(readout(page)).not.toContainText('busiest')
})

test('hovering previews a week and leaving returns to the pinned one; a click pins', async ({ page }) => {
  await page.goto('')
  const box = (await visibleBox(page))!
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2)
  await expect(readout(page)).toContainText(`Week of ${AT_TENTH}`)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(BUSIEST_INDEX + 1))

  await page.mouse.move(box.x + box.width / 2, box.y - 60)
  await expect(readout(page)).toContainText('was the busiest complete week')

  await clickAt(page, 0.75)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '40')
  await page.getByRole('button', { name: 'Explore this week' }).hover()
  await expect(readout(page)).toContainText(`Week of ${AT_THREE_QUARTERS}`)
})

test('a previewed week does not stay in the readout once focus leaves the slider', async ({ page }) => {
  // Tall enough that moving focus never scrolls, so the pointer really stays over the previewed week.
  await page.setViewportSize({ width: 1440, height: 1400 })
  await page.goto('')
  const box = (await visibleBox(page))!
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2)
  await expect(readout(page)).toContainText(`Week of ${AT_TENTH}`)
  await slider(page).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Explore this week' })).toBeFocused()
  await expect(readout(page)).toContainText('was the busiest complete week')
})

test('Explore this week is off for a week the export does not reach, and works for the others', async ({ page }) => {
  await page.goto('')
  const explore = page.getByRole('button', { name: 'Explore this week' })
  await expect(explore).not.toHaveAttribute('aria-disabled', 'true')

  await yearButton(page, 2023).click()
  await slider(page).focus()
  await page.keyboard.press('Home')
  await expect(readout(page)).toContainText('not in your export')
  await expect(explore).toHaveAttribute('aria-disabled', 'true')
  await explore.click({ force: true })
  await expect(readout(page)).toBeVisible()
  await expect(page.locator('.timeline-bars')).toHaveCount(0)

  await slider(page).focus()
  await page.keyboard.press('Escape')
  await expect(explore).not.toHaveAttribute('aria-disabled', 'true')
})

test('Explore this week is also off for a week the timeline holds but the chat report does not reach', async ({ page }) => {
  await walkTo(page, 2026, OUTSIDE.index)
  await expect(readout(page)).toContainText(`Week of ${OUTSIDE.week}: not in your export.`)
  await expect(page.getByRole('button', { name: 'Explore this week' })).toHaveAttribute('aria-disabled', 'true')
})

test('dragging across the skyline scrubs through the weeks', async ({ page }) => {
  await page.goto('')
  const box = (await visibleBox(page))!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.2, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 8 })
  await page.mouse.up()
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(AT_SIXTIETH))
})

test('Explore this week opens the demo timeline at that week', async ({ page }) => {
  await page.goto('')
  await slider(page).focus()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button', { name: 'Explore this week' }).click()

  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Weeks', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const chosen = page.locator('.timeline-bars li[aria-current="true"]')
  await expect(chosen).toHaveCount(1)
  await expect(chosen).toContainText(`Week of ${WEEK_BEFORE.week}: ${WEEK_BEFORE.messages} message`)
  await expect(chosen).toBeInViewport()
})

plain('Explore this week goes straight to the timeline on a first visit, while Explore the demo still shows the intro', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore this week' }).click()
  await expect(page.locator('.timeline-bars li[aria-current="true"]')).toHaveCount(1)
  await expect(page.getByTestId('intro-step')).toHaveCount(0)

  await page.getByRole('button', { name: 'Clear and close' }).click()
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
})

test('opening a real export discards the demo week', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'after-hours-'))
  const folder = join(root, 'export')
  const reports = demoExport()
  for (const name of ['chat_report', 'location_report', 'login_report', 'right_now_report'] as const) {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, `${name}.json`), JSON.stringify(reports[name]))
  }

  await page.goto('')
  await page.getByRole('button', { name: 'Explore this week' }).click()
  await expect(page.locator('.timeline-bars li[aria-current="true"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear and close' }).click()

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open your export' }).click()
  await (await chooser).setFiles(folder)
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Months', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.timeline-bars li[aria-current="true"]')).toHaveCount(0)
})

test('the table lists every week and the chart comes back', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Show as a table' }).click()
  const table = page.getByTestId('skyline-table')
  await expect(table.getByRole('columnheader')).toHaveText(['Week starting', 'Messages sent', 'Sent at night', 'Conversations', 'In the export'])
  await expect(table.locator('tbody tr')).toHaveCount(SLOTS)
  const row = table.locator('tbody tr', { has: page.getByRole('rowheader', { name: BUSIEST[2024].week }) })
  await expect(row.getByRole('cell').nth(0)).toHaveText(BUSIEST[2024].messages)
  await expect(slider(page)).toBeHidden()

  await page.getByRole('button', { name: 'Show as a chart' }).click()
  await expect(slider(page)).toBeVisible()
  await expect(table).toHaveCount(0)
})

test.describe('motion', () => {
  test('windows light up once, within 650 ms', async ({ page }) => {
    await page.goto('')
    await expect(slider(page)).toBeVisible()
    const timings = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation && animation.animationName === 'light')
        .map((animation) => {
          const { endTime, iterations } = animation.effect!.getComputedTiming()
          return { endTime: Number(endTime), iterations }
        }),
    )
    expect(timings.length).toBeGreaterThan(0)
    for (const { endTime, iterations } of timings) {
      expect(endTime).toBeLessThanOrEqual(650)
      expect(iterations).toBe(1)
    }
  })

  test('switching to the table and back does not light the windows again', async ({ page }) => {
    await page.goto('')
    await expect(slider(page)).toBeVisible()
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)))
    await page.getByRole('button', { name: 'Show as a table' }).click()
    await page.getByRole('button', { name: 'Show as a chart' }).click()
    await expect(slider(page)).toBeVisible()
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.animationName === 'light' && a.playState === 'running').length)
    expect(running).toBe(0)
    const opacity = await page.locator('[data-windows]').first().evaluate((el) => getComputedStyle(el).opacity)
    expect(opacity).toBe('1')
  })

  test.describe('reduced', () => {
    test.use({ reducedMotion: 'reduce' })

    test('shows the final state at once', async ({ page }) => {
      await page.goto('')
      await expect(page.getByTestId('skyline-building')).toHaveCount(SLOTS)
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.animationName === 'light').length)
      expect(running).toBe(0)
      const opacity = await page.locator('[data-windows]').first().evaluate((el) => getComputedStyle(el).opacity)
      expect(opacity).toBe('1')
    })
  })
})

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

for (const width of [1440, 1280, 390, 375]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('fits without sideways scroll and keeps the disclaimer visible', async ({ page }) => {
      await page.goto('')
      await expect(slider(page)).toBeVisible()
      expect(await noSideways(page)).toBe(true)
      await expect(page.getByText('Not affiliated with Grindr')).toBeVisible()
      await page.getByRole('button', { name: 'Show as a table' }).click()
      expect(await noSideways(page)).toBe(true)
    })
  })
}

test.describe('layout', () => {
  test.describe('desktop', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('puts the text on top and the skyline edge to edge below it, with the readout inside the container', async ({ page }) => {
      await page.goto('')
      await expect(slider(page)).toBeVisible()
      const heading = (await page.getByRole('heading', { level: 1 }).boundingBox())!
      const open = (await page.getByRole('button', { name: 'Open your export' }).boundingBox())!
      const chart = (await slider(page).boundingBox())!
      expect(heading.y + heading.height).toBeLessThan(chart.y)
      expect(open.y + open.height).toBeLessThan(chart.y)
      expect(chart.x).toBeLessThanOrEqual(1)
      expect(chart.x + chart.width).toBeGreaterThanOrEqual(1439)
      const read = (await readout(page).boundingBox())!
      expect(read.y).toBeGreaterThan(chart.y + chart.height - 1)
      expect(read.x).toBeGreaterThan(100)
      expect(read.width).toBeLessThan(1030)
      expect(await noSideways(page)).toBe(true)
    })

    test('keeps the whole skyline and its readout heading inside the first screen', async ({ page }) => {
      await page.goto('')
      await expect(slider(page)).toBeVisible()
      const tops = await page.getByTestId('skyline-building').evaluateAll((nodes) => nodes.map((node) => node.querySelector('rect')!.getBoundingClientRect()))
      const roof = Math.min(...tops.map((box) => box.top))
      const baseline = Math.max(...tops.map((box) => box.bottom))
      expect(roof).toBeGreaterThanOrEqual(0)
      expect(baseline).toBeLessThanOrEqual(900)
      const heading = (await readout(page).locator('.insight').boundingBox())!
      expect(heading.y + heading.height).toBeLessThanOrEqual(900)
    })
  })

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('stacks headline, support, full width actions, then the edge to edge skyline and its readout', async ({ page }) => {
      await page.goto('')
      await expect(slider(page)).toBeVisible()
      const y = async (locator: ReturnType<Page['locator']>) => (await locator.boundingBox())!.y
      const heading = await y(page.getByRole('heading', { level: 1 }))
      const preview = await y(slider(page))
      const readoutY = await y(readout(page))
      const open = page.getByRole('button', { name: 'Open your export' })
      const demo = page.getByRole('button', { name: 'Explore the demo' })
      expect(heading).toBeLessThan(await y(open))
      expect(await y(open)).toBeLessThan(await y(demo))
      expect(await y(demo)).toBeLessThan(preview)
      expect(preview).toBeLessThan(readoutY)
      const chart = (await slider(page).boundingBox())!
      expect(chart.x).toBeLessThanOrEqual(1)
      expect(chart.x + chart.width).toBeGreaterThanOrEqual(389)
      const viewport = 390
      expect((await open.boundingBox())!.width).toBeGreaterThan(viewport - 64)
      expect((await demo.boundingBox())!.width).toBeGreaterThan(viewport - 64)
    })

    test('has the top of the skyline inside the first screen', async ({ page }) => {
      await page.goto('')
      await expect(slider(page)).toBeVisible()
      const tops = await page.getByTestId('skyline-building').evaluateAll((nodes) => nodes.map((node) => node.querySelector('rect')!.getBoundingClientRect().top))
      expect(Math.min(...tops)).toBeLessThan(844)
      expect((await slider(page).boundingBox())!.y).toBeLessThan(844)
    })

    test('scrubs weeks with a finger drag', async ({ page }) => {
      await page.goto('')
      const box = (await visibleBox(page))!
      const cdp = await page.context().newCDPSession(page)
      const y = box.y + box.height / 2
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.2, y }] })
      for (let step = 1; step <= 5; step++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * (0.2 + 0.08 * step), y }] })
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(slider(page)).toHaveAttribute('aria-valuenow', String(AT_SIXTIETH))
    })

    test('uses the four-hour blocks after Explore this week, with no second phone grid', async ({ page }) => {
      await page.goto('')
      await page.getByRole('button', { name: 'Explore this week' }).click()
      const week = page.getByRole('region', { name: 'Your week' })
      await expect(week.getByTestId('week-blocks')).toBeVisible()
      await expect(week.getByTestId('heatmap')).toHaveCount(0)
    })
  })
})
