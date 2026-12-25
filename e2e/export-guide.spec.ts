import { expect, test } from './fixtures'

test.use({ timezoneId: 'UTC' })

const LINK = 'How to get your Grindr export'
const LANDING = 'Every night on Grindr leaves a skyline'

test('the landing page reaches the guide, focuses its heading, and Back returns', async ({ page }) => {
  await page.goto('')
  await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
  await page.getByRole('link', { name: LINK }).first().click()
  await expect(page).toHaveURL(/#export-guide$/)
  await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
  await expect(page.locator('.guide').getByText('Not affiliated with Grindr')).toBeVisible()
  await expect(page.locator('.guide').getByText('Checked on 25 December 2026')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
})

test('the guide is first-class next to Open your export', async ({ page }) => {
  await page.goto('')
  const open = (await page.getByRole('button', { name: 'Open your export' }).boundingBox())!
  const link = (await page.locator('.landing-actions').getByRole('link', { name: LINK }).boundingBox())!
  expect(Math.abs(link.y - open.y)).toBeLessThan(200)
})

test('the Methods page reaches the guide, and Back returns to Methods', async ({ page }) => {
  await page.goto('#methods')
  await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeVisible()
  await page.getByRole('link', { name: LINK }).click()
  await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeVisible()
})

test('every step links to a Grindr page, and the last steps use the real button names', async ({ page }) => {
  await page.goto('#export-guide')
  const steps = page.getByTestId('guide-step')
  expect(await steps.count()).toBeGreaterThanOrEqual(5)
  for (const step of await steps.all()) {
    const href = await step.getByRole('link').first().getAttribute('href')
    expect(href).toMatch(/^https:\/\/help\.grindr\.com\//)
  }
  const text = (await page.getByTestId('guide-open-here').innerText()).replace(/\s+/g, ' ')
  for (const name of ['Open your export', 'Open a ZIP file or get folder help', 'Choose the zip', 'Open the zip']) expect(text).toContain(name)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 700 } })

  test('the guide fits without sideways scroll', async ({ page }) => {
    await page.goto('#export-guide')
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  test('Back returns to the same place on the landing page', async ({ page }) => {
    await page.goto('')
    const link = page.locator('.landing-actions').getByRole('link', { name: LINK })
    await link.scrollIntoViewIfNeeded()
    await page.evaluate(() => scrollBy(0, 40))
    const before = await page.evaluate(() => scrollY)
    expect(before).toBeGreaterThan(0)
    await link.click()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await page.goBack()
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3)
  })
})

test.describe('on a short screen', () => {
  test.use({ viewport: { width: 375, height: 300 } })

  test('Back from the guide returns to the reading position on Methods', async ({ page }) => {
    await page.goto('#methods')
    const link = page.getByRole('link', { name: LINK })
    await link.scrollIntoViewIfNeeded()
    await page.evaluate(() => scrollBy(0, 120))
    const before = await page.evaluate(() => scrollY)
    expect(before).toBeGreaterThan(0)
    await link.click()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeVisible()
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3)
  })

  test('two visits to the guide each keep their own reading position', async ({ page }) => {
    await page.goto('')
    await page.getByRole('link', { name: LINK }).first().click()
    const footer = page.locator('footer').getByRole('link', { name: 'How every number is counted' })
    await footer.scrollIntoViewIfNeeded()
    const first = await page.evaluate(() => scrollY)
    expect(first).toBeGreaterThan(200)
    await footer.click()
    await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeFocused()
    await page.getByRole('link', { name: LINK }).click()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
    await page.evaluate(() => scrollTo(0, 100))
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeVisible()
    expect(Math.abs((await page.evaluate(() => scrollY)) - first)).toBeLessThan(3)
  })

  test('jumping straight from one guide visit to the other restores that visit', async ({ page }) => {
    await page.goto('')
    await page.getByRole('link', { name: LINK }).first().click()
    const footer = page.locator('footer').getByRole('link', { name: 'How every number is counted' })
    await footer.scrollIntoViewIfNeeded()
    const first = await page.evaluate(() => scrollY)
    await footer.click()
    await page.getByRole('link', { name: LINK }).click()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
    await page.evaluate(() => scrollTo(0, 100))
    await page.evaluate(() => history.go(-2))
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(first - 3)
    expect(Math.abs((await page.evaluate(() => scrollY)) - first)).toBeLessThan(3)
  })

  test('Forward to the guide restores where it was left', async ({ page }) => {
    await page.goto('')
    await page.getByRole('link', { name: LINK }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
    await page.evaluate(() => scrollTo(0, 150))
    await page.goBack()
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeVisible()
    expect(Math.abs((await page.evaluate(() => scrollY)) - 150)).toBeLessThan(3)
  })
})

test.describe('with a conversation open on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('visiting Methods and the check page keeps the conversation', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    await page.getByRole('region', { name: 'Scrollable conversation list' }).locator('[data-open]').first().click()
    const heading = page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })
    await expect(heading).toBeVisible()
    await page.locator('footer').getByRole('link', { name: 'How every number is counted' }).click()
    await page.locator('footer').getByRole('link', { name: 'Check it yourself' }).click()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'How every number in After Hours is counted' })).toBeVisible()
    await expect(page.getByTestId('conversation-detail')).toHaveClass(/has-detail/)
    await page.goBack()
    await expect(heading).toBeVisible()
  })
})

test('opening the guide fetches nothing from another origin', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== origin) foreign.push(url)
  })
  await page.goto('')
  await page.getByRole('link', { name: LINK }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
  await page.waitForLoadState('networkidle')
  expect(foreign).toEqual([])
})

test.describe('landing scroll across the guide and Check', () => {
  test.use({ viewport: { width: 1280, height: 700 } })

  const openGuide = async (page: import('@playwright/test').Page) => {
    await page.goto('')
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    await page.evaluate(() => scrollTo(0, 150))
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(150)
    // A locator click would scroll the link into view first and move the page to the top.
    const box = (await page.getByRole('link', { name: LINK }).first().boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeFocused()
  }

  test('Back from the guide restores the landing scroll', async ({ page }) => {
    await openGuide(page)
    await page.goBack()
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - 150)).toBeLessThan(4)
  })

  test('Back twice from Check through the guide restores the landing scroll', async ({ page }) => {
    await openGuide(page)
    await page.evaluate(() => scrollTo(0, 100))
    await page.locator('footer').getByRole('link', { name: 'Check it yourself' }).click()
    await expect(page).toHaveURL(/#check$/)
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: LINK })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - 150)).toBeLessThan(4)
  })

  test('jumping back two entries from Check restores the landing scroll', async ({ page }) => {
    await openGuide(page)
    await page.locator('footer').getByRole('link', { name: 'Check it yourself' }).click()
    await expect(page).toHaveURL(/#check$/)
    await page.evaluate(() => scrollTo(0, 60))
    await page.evaluate(() => history.go(-2))
    await expect(page.getByRole('heading', { name: LANDING })).toBeVisible()
    await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - 150)).toBeLessThan(4)
  })
})
