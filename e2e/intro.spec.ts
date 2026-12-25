import { expect, test } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'
import { introFacts } from '../src/core/intro'

const facts = introFacts(analyze(demoExport(), { timeZone: 'UTC' }))!
const slide = (page: import('@playwright/test').Page) => page.getByRole('heading', { level: 1 })

test.use({ timezoneId: 'UTC' })

test('a first visit starts with the intro and never advances on its own', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(slide(page)).toHaveText('What your export covers')
  await expect(slide(page)).toBeFocused()
  await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
  await page.waitForTimeout(1500)
  await expect(slide(page)).toHaveText('What your export covers')
  await expect(page.getByTestId('total')).toHaveCount(0)
})

test('the buttons walk through five slides and end in the Explorer', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  const titles = ['What your export covers', 'How much you wrote', 'Your week and your nights', 'Your first message', 'Your longest conversation']
  for (const [i, title] of titles.entries()) {
    await expect(slide(page)).toHaveText(title)
    await expect(slide(page)).toBeFocused()
    if (i < titles.length - 1) await page.getByRole('button', { name: 'Next' }).click()
  }
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText(`${facts.nightPercent}%`)).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('button', { name: 'Skip intro' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Explore your export' }).click()
  await expect(page.getByTestId('total')).toHaveText(facts.messages.toLocaleString('en-GB'))
  await expect(page.getByRole('heading', { name: 'Your week' })).toBeVisible()
})

test('the slides show this export, with no score or archetype', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(facts.messages.toLocaleString('en-GB'), { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(`Your busiest day of the week was ${facts.busiestDay}.`)).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(new RegExp(`at ${facts.first.time}\\.`))).toBeVisible()
  await expect(page.getByText(/score|rank|type of person/i)).toHaveCount(0)
})

test('arrow keys move through the slides', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(slide(page)).toHaveText('What your export covers')
  await page.keyboard.press('ArrowRight')
  await expect(slide(page)).toHaveText('How much you wrote')
  await page.keyboard.press('ArrowLeft')
  await expect(slide(page)).toHaveText('What your export covers')
  await page.keyboard.press('ArrowLeft')
  await expect(slide(page)).toHaveText('What your export covers')
})

test('tapping the slide moves on and swiping moves in both directions', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.locator('.slide').click()
  await expect(slide(page)).toHaveText('How much you wrote')

  const box = (await page.locator('.slide').boundingBox())!
  const y = box.y + 40
  // A mouse drag across text selects it, so the swipe is made with a finger.
  const cdp = await page.context().newCDPSession(page)
  const swipe = async (from: number, to: number) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] })
    for (let step = 1; step <= 5; step++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + ((to - from) * step) / 5, y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await swipe(box.x + box.width - 20, box.x + 20)
  await expect(slide(page)).toHaveText('Your week and your nights')
  await swipe(box.x + 20, box.x + box.width - 20)
  await expect(slide(page)).toHaveText('How much you wrote')
})

test('the intro can be skipped, and is skipped when another export is opened in the same tab', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Skip intro' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
  await page.getByRole('button', { name: 'Clear and close' }).click()
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(page.getByTestId('intro-step')).toHaveCount(0)
  const stored = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookies: document.cookie }))
  expect(stored).toEqual({ local: 0, session: 0, cookies: '' })
})

test('every control is reachable by keyboard with a visible focus ring', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(slide(page)).toHaveText('What your export covers')
  await expect(slide(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.slide summary')).toBeFocused()
  await page.keyboard.press('Tab')
  const next = page.getByRole('button', { name: 'Next' })
  await expect(next).toBeFocused()
  expect(await next.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Skip intro' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('total')).toBeVisible()
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the slides do not animate', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    expect(await page.locator('.slide').evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  })
})

for (const width of [1280, 375]) {
  test(`no sideways scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    for (let i = 0; i < 5; i++) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.keyboard.press('ArrowRight')
    }
  })
}
