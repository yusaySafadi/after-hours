import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { test as plain } from '@playwright/test'
import { expect, test } from './fixtures'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'
import { dayText } from '../src/dates'

test.use({ timezoneId: 'UTC' })

const weeks = analyze(demoExport(), { timeZone: 'UTC' }).timeline.week
const full = weeks.filter((week) => week.state === 'full')
const busiestCount = Math.max(...full.map((week) => week.count))
const busiest = full.find((week) => week.count === busiestCount)!

const slider = (page: Page) => page.getByRole('slider')
const readout = (page: Page) => page.getByTestId('skyline-readout')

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
  await expect(slider(page)).toHaveAttribute('aria-valuemax', String(weeks.length))
  await expect(page.getByTestId('skyline-building')).toHaveCount(weeks.length)
  await expect(page.getByTestId('skyline-moon')).toHaveCount(1)
  await expect(readout(page)).toContainText(`The week of ${dayText(busiest.start)} was the busiest complete week, with ${busiest.count.toLocaleString('en-GB')} messages.`)
  await expect(readout(page)).toContainText(/Across \d+ conversations? that week\. [\d,]+ sent at night \(18:00 to 06:00\)\./)
  await expect(readout(page)).toContainText(/lit windows?, one for (each|every \d+) night messages?( or fewer)?\./)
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
  expect(ratios.windows).toBeGreaterThanOrEqual(3)
  expect(ratios.marker).toBeGreaterThanOrEqual(3)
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
  const index = weeks.findIndex((week) => week.start === busiest.start)
  await slider(page).focus()
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(index + 1))

  await page.keyboard.press('ArrowLeft')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(index))
  await expect(readout(page)).toContainText(`Week of ${dayText(weeks[index - 1].start)}: ${weeks[index - 1].count.toLocaleString('en-GB')} message`)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', new RegExp(`^Week of ${dayText(weeks[index - 1].start)}, `))

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(index + 2))

  await page.keyboard.press('Home')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('ArrowLeft')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('End')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(weeks.length))

  await page.keyboard.press('Escape')
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(index + 1))
  await expect(readout(page)).toContainText('was the busiest complete week')
})

test('a partial week at the edge is drawn but never named the busiest', async ({ page }) => {
  await page.goto('')
  const index = weeks.findIndex((week) => week.state === 'partial' && week.count > 0)
  expect(index).toBeGreaterThan(0)
  await slider(page).focus()
  await page.keyboard.press('Home')
  for (let step = 0; step < index; step++) await page.keyboard.press('ArrowRight')
  await expect(readout(page)).toContainText(`Week of ${dayText(weeks[index].start)}: ${weeks[index].count.toLocaleString('en-GB')} message`)
  await expect(readout(page)).toContainText('Partial week')
  await expect(readout(page)).not.toContainText('busiest')
})

test('hovering previews a week and leaving returns to the pinned one; a click pins', async ({ page }) => {
  await page.goto('')
  const pinned = weeks.findIndex((week) => week.start === busiest.start)
  const box = (await visibleBox(page))!
  const share = 0.1
  const hovered = Math.floor(share * weeks.length)
  await page.mouse.move(box.x + box.width * share, box.y + box.height / 2)
  await expect(readout(page)).toContainText(`Week of ${dayText(weeks[hovered].start)}`)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(pinned + 1))

  await page.mouse.move(box.x + box.width / 2, box.y - 60)
  await expect(readout(page)).toContainText('was the busiest complete week')

  await clickAt(page, 0.75)
  const clicked = Math.floor(0.75 * weeks.length)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(clicked + 1))
  await page.getByRole('button', { name: 'Explore this week' }).hover()
  await expect(readout(page)).toContainText(`Week of ${dayText(weeks[clicked].start)}`)
})

test('dragging across the skyline scrubs through the weeks', async ({ page }) => {
  await page.goto('')
  const box = (await visibleBox(page))!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.2, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 8 })
  await page.mouse.up()
  await expect(slider(page)).toHaveAttribute('aria-valuenow', String(Math.floor(0.6 * weeks.length) + 1))
})

test('Explore this week opens the demo timeline at that week', async ({ page }) => {
  await page.goto('')
  await slider(page).focus()
  await page.keyboard.press('ArrowLeft')
  const week = weeks[weeks.findIndex((w) => w.start === busiest.start) - 1]
  await page.getByRole('button', { name: 'Explore this week' }).click()

  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Weeks', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const chosen = page.locator('.timeline-bars li[aria-current="true"]')
  await expect(chosen).toHaveCount(1)
  await expect(chosen).toContainText(`Week of ${dayText(week.start)}: ${week.count.toLocaleString('en-GB')} message`)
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
  await expect(table.locator('tbody tr')).toHaveCount(weeks.length)
  const row = table.locator('tbody tr', { has: page.getByRole('rowheader', { name: dayText(busiest.start) }) })
  await expect(row.getByRole('cell').nth(0)).toHaveText(busiest.count.toLocaleString('en-GB'))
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
      await expect(page.getByTestId('skyline-building')).toHaveCount(weeks.length)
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
      await expect(slider(page)).toHaveAttribute('aria-valuenow', String(Math.floor(0.6 * weeks.length) + 1))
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
