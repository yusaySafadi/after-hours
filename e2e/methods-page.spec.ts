import { expect, test } from './fixtures'
import { test as plain } from '@playwright/test'
import type { Page } from '@playwright/test'

test.use({ timezoneId: 'UTC' })

const LINK = 'How every number is counted'
const TITLE = 'How every number in After Hours is counted'

const footerLink = (page: Page) => page.locator('footer').getByRole('link', { name: LINK })

const demo = async (page: Page) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
}

test('the landing page reaches it from the footer and from the skyline note', async ({ page }) => {
  await page.goto('')
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeFocused()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()

  const note = page.locator('.landing-preview .method')
  await note.scrollIntoViewIfNeeded()
  await note.locator('summary').click()
  await note.getByRole('link', { name: LINK }).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('the Explorer reaches it from the footer and from each How this is counted', async ({ page }) => {
  await demo(page)
  for (const selector of ['.week', '.timeline', '.conversations', '.coverage']) {
    const note = page.locator(selector).first().locator('details.method').first()
    await note.scrollIntoViewIfNeeded()
    await note.locator('summary').click()
    await note.getByRole('link', { name: LINK }).click()
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
    await page.goBack()
    await expect(page.getByTestId('total')).toBeVisible()
  }
  const total = page.locator('section[aria-labelledby="title"] > details.method').first()
  await total.locator('summary').click()
  await total.getByRole('link', { name: LINK }).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.goBack()
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('a conversation reaches it from its facts', async ({ page }) => {
  await demo(page)
  await page.locator('.conversation-table .open').first().click()
  const note = page.getByTestId('conversation-detail').locator('details.method')
  await note.locator('summary').click()
  await note.getByRole('link', { name: LINK }).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('the check page reaches it from the footer', async ({ page }) => {
  await page.goto('#check')
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
})

test('it explains the night rule and every metric, using the words of the notes', async ({ page }) => {
  await page.goto('#methods')
  const night = page.locator('section[aria-labelledby="methods-night"]')
  await expect(night).toContainText('Night is 18:00 to 06:00 in the viewing time zone. It belongs to the evening it starts, so 01:00 on a Sunday is part of Saturday night.')
  await expect(night).toContainText('Friday night')
  await expect(night).toContainText('divided by all your messages')
  const titles = await page.getByTestId('methods-section').getByRole('heading', { level: 2 }).allInnerTexts()
  expect(titles).toEqual(['Night', 'Total messages', 'Your week', 'Your months, weeks and days', 'The skyline', 'Your conversations', 'Facts about one conversation', 'The sentences above the charts', 'What your export covers', 'The question mark buttons'])
  for (const text of ['Conversation size', 'Conversation span', 'Longest quiet gap', 'First message', 'Message categories', 'A duplicate record counts once.', 'The moon hangs over the busiest complete week']) {
    await expect(page.locator('.methods')).toContainText(text)
  }
})

test('it defines the glossary terms the app uses', async ({ page }) => {
  await page.goto('#methods')
  const terms = await page.getByTestId('methods-term').locator('dt').allInnerTexts()
  expect(terms).toEqual(['Export', 'Report', 'Coverage', 'Demo export', 'Conversation', 'Other person', 'Message', 'Message type', 'Message category', 'Character', 'Viewing time zone', 'Masking', 'Explorer', 'Skyline', 'Window', 'Moon', 'Intro'])
  await expect(page.getByTestId('methods-term').filter({ hasText: 'Moon' }).locator('dd')).toHaveText('The crescent over the busiest complete week in the skyline. A partial week never gets it.')
})

test('it opens straight from a link, and Back to After Hours leads to the start', async ({ page }) => {
  await page.goto('#methods')
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await expect(page.getByRole('heading', { name: TITLE })).toHaveCount(0)
})

test('browser Back returns to the same place in the Explorer, with its choices kept', async ({ page }) => {
  await demo(page)
  await page.getByRole('button', { name: 'Weeks' }).click()
  await expect(page.getByRole('button', { name: 'Weeks' })).toHaveAttribute('aria-pressed', 'true')
  const note = page.locator('.coverage').first().locator('details.method')
  await note.scrollIntoViewIfNeeded()
  await note.locator('summary').click()
  const link = note.getByRole('link', { name: LINK })
  await link.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(500)
  await link.click()
  await expect(page).toHaveURL(/#methods$/)
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)

  await page.goBack()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Weeks' })).toHaveAttribute('aria-pressed', 'true')
  await expect(note).toHaveAttribute('open', '')
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3)
})

test('the link back stays inside the app after the person came to Methods by browser Back', async ({ page }) => {
  await page.goto('#methods')
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page).toHaveURL(/#home$/)
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
})

test('a Ctrl-click on the Methods link opens another tab and does not mark the entry it was clicked on', async ({ page }) => {
  await page.goto('#methods')
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await footerLink(page).click({ modifiers: ['ControlOrMeta'] })
  await page.goBack()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.getByRole('link', { name: 'Back to After Hours' }).click()
  await expect(page).toHaveURL(/#home$/)
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
})

test('a Shift-click or Ctrl-click on Back to After Hours keeps the browser default and leaves the page on Methods', async ({ page, context }) => {
  await page.goto('')
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  for (const modifiers of [['Shift'], ['ControlOrMeta']] as const) {
    const opened = context.waitForEvent('page')
    await page.getByRole('link', { name: 'Back to After Hours' }).click({ modifiers: [...modifiers] })
    await (await opened).close()
    await expect(page).toHaveURL(/#methods$/)
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  }
})

test('a page that finishes loading behind Methods does not move focus or scroll on it', async ({ page }) => {
  await page.goto('')
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeFocused()
  await page.evaluate(() => scrollTo(0, 400))
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(300)
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.landing .choices .choice:not(.primary)')!.click())
  await expect(page.locator('.intro, .result-section, [data-testid="total"]').first()).toBeAttached()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(before)
})

test('Back after the page behind Methods changed starts the new page at the top', async ({ page }) => {
  await demo(page)
  await page.getByRole('button', { name: 'Clear and close' }).click()
  await expect(page.getByRole('heading', { name: 'Every night on Grindr leaves a skyline' })).toBeVisible()
  await page.evaluate(() => scrollTo(0, 400))
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  await footerLink(page).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeFocused()
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.landing .choices .choice:not(.primary)')!.click())
  await expect(page.locator('.intro, .result-section, [data-testid="total"]').first()).toBeAttached()
  await page.goBack()
  await expect(page.getByTestId('total')).toBeVisible()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

plain('browser Back returns to the intro slide the person was on', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  await page.locator('.slide summary').click()
  await page.locator('.slide').getByRole('link', { name: LINK }).click()
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.goBack()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  await expect(page.locator('.slide details')).toHaveAttribute('open', '')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('an open conversation survives a visit to the Methods page, by Back and by the link back', async ({ page }) => {
    await demo(page)
    await page.locator('.conversation-table .open').first().tap()
    const detail = page.getByTestId('conversation-detail')
    const heading = detail.getByRole('heading', { level: 3 })
    await expect(heading).toBeVisible()
    const title = await heading.innerText()

    await footerLink(page).tap()
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
    await page.goBack()
    await expect(heading).toHaveText(title)
    await expect(detail.getByRole('button', { name: 'Back to your conversations' })).toBeVisible()

    await footerLink(page).tap()
    await page.getByRole('link', { name: 'Back to After Hours' }).tap()
    await expect(heading).toHaveText(title)
    await detail.getByRole('button', { name: 'Back to your conversations' }).tap()
    await expect(detail.getByRole('heading', { level: 3 })).toHaveCount(0)
    await expect(page.getByTestId('total')).toBeVisible()
  })

  test('a tap on the footer link opens the page without sideways scrolling, and Back returns', async ({ page }) => {
    await demo(page)
    await footerLink(page).tap()
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.goBack()
    await expect(page.getByTestId('total')).toBeVisible()
  })

  test('a screen that widens while Methods shows does not scroll it or move focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await demo(page)
    await page.locator('.conversation-table .open').first().tap()
    await expect(page.getByTestId('conversation-detail')).toBeVisible()
    await footerLink(page).tap()
    const heading = page.getByRole('heading', { name: TITLE })
    await expect(heading).toBeFocused()
    const before = await page.evaluate(() => scrollY)
    expect(before).toBe(0)
    await page.setViewportSize({ width: 1024, height: 800 })
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => scrollY)).toBe(before)
    await expect(heading).toBeFocused()
    await page.setViewportSize({ width: 390, height: 800 })
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => scrollY)).toBe(before)
    await expect(heading).toBeFocused()
  })
})
