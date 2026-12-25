import { test as plain } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

test.use({ timezoneId: 'UTC' })

async function intro(page: Page) {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
}

async function demo(page: Page) {
  await intro(page)
  await expect(page.getByTestId('total')).toBeVisible()
}

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test.describe('320 px wide screen', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

  test('the time zone picker stays inside the screen, even with a long zone name', async ({ page }) => {
    await demo(page)
    await page.getByLabel('Time zone for dates and times').selectOption('America/Argentina/Rio_Gallegos')
    const box = (await page.locator('#zone').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    expect(await noSideways(page)).toBe(true)
  })

  test('every legend item is whole and inside the screen', async ({ page }) => {
    await demo(page)
    const items = await page.locator('.legend li').all()
    expect(items.length).toBeGreaterThan(5)
    for (const item of items) {
      const box = (await item.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(320)
      expect(await item.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    }
  })
})

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  // Hand-worked: the grid is 7 rows by 24 hours, so a row is 0 to 6 and an hour is 0 to 23.
  test('the week grid keeps its place with Page Up, Page Down, Ctrl+Home and Ctrl+End', async ({ page }) => {
    await demo(page)
    const grid = page.getByTestId('heatmap')
    await grid.locator('[data-cell="3-10"]').focus()
    await page.keyboard.press('PageDown')
    await expect(grid.locator('[data-cell="6-10"]')).toBeFocused()
    await page.keyboard.press('PageUp')
    await expect(grid.locator('[data-cell="0-10"]')).toBeFocused()
    await page.keyboard.press('Control+End')
    await expect(grid.locator('[data-cell="6-23"]')).toBeFocused()
    await page.keyboard.press('Control+Home')
    await expect(grid.locator('[data-cell="0-0"]')).toBeFocused()
    await page.keyboard.press('End')
    await expect(grid.locator('[data-cell="0-23"]')).toBeFocused()
  })

  test('only cells that can be chosen say whether they are selected', async ({ page }) => {
    await demo(page)
    const cells = page.getByTestId('cell')
    const empty = await cells.evaluateAll((all) => all.filter((cell) => cell.classList.contains('step-0')).map((cell) => cell.getAttribute('aria-selected')))
    expect(empty.length).toBeGreaterThan(0)
    expect(new Set(empty)).toEqual(new Set([null]))
    const withMessages = await cells.evaluateAll((all) => all.filter((cell) => !cell.classList.contains('step-0')).map((cell) => cell.getAttribute('aria-selected')))
    expect(new Set(withMessages)).toEqual(new Set(['false']))
  })

  test('the open conversation is marked as current, and Escape closes it', async ({ page }) => {
    await demo(page)
    const list = page.getByRole('region', { name: 'Your conversations' })
    const first = list.locator('[data-open]').first()
    await first.click()
    await expect(first).toHaveAttribute('aria-current', 'true')
    await expect(first).not.toHaveAttribute('aria-pressed', /.*/)
    await expect(list.locator('[data-open][aria-current="true"]')).toHaveCount(1)
    const detail = page.getByTestId('conversation-detail')
    await expect(detail.getByRole('heading', { level: 3 })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(detail.getByRole('heading', { level: 3 })).toHaveCount(0)
    await expect(first).toBeFocused()
    await expect(first).not.toHaveAttribute('aria-current', /.*/)
  })

  test('Escape on an open explanation closes only the explanation', async ({ page }) => {
    await demo(page)
    const list = page.getByRole('region', { name: 'Your conversations' })
    await list.locator('[data-open]').first().click()
    const detail = page.getByTestId('conversation-detail')
    await detail.getByRole('button', { name: 'How the first message is worked out' }).click()
    await expect(page.locator('.formula-panel:popover-open')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
    await expect(detail.getByRole('heading', { level: 3 })).toHaveCount(1)
  })

  // Hand-worked with --dusk #a8a2c8 on --sky #110e24: the lighter colour has luminance 0.3787, the darker 0.0087, so (0.3787 + 0.05) / (0.0087 + 0.05) = 7.3 or more. The test keeps a wide margin over the 3:1 limit.
  test('the Show text box is drawn in the page colours, and has a mark when checked', async ({ page }) => {
    await demo(page)
    const list = page.getByRole('region', { name: 'Your conversations' })
    await list.locator('[data-open]').first().click()
    const box = page.getByRole('checkbox', { name: 'Show text' })
    const style = () =>
      box.evaluate((el) => {
        const css = getComputedStyle(el)
        return { appearance: css.appearance, border: css.borderTopColor, width: css.borderTopWidth, fill: css.backgroundColor, behind: getComputedStyle(document.body).backgroundColor }
      })
    const off = await style()
    expect(off.appearance).toBe('none')
    expect(off.border).toBe('rgb(168, 162, 200)')
    expect(off.width).toBe('2px')
    expect(off.behind).toBe('rgb(17, 14, 36)')
    await box.check()
    const on = await style()
    expect(on.fill).toBe('rgb(243, 168, 216)')
    expect(await box.evaluate((el) => getComputedStyle(el, '::after').content)).not.toBe('none')
  })
})

test.describe('skip link', () => {
  test('is the first stop, hidden until focused, and moves focus to the main content', async ({ page }) => {
    await page.goto('')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    const hiddenBox = (await skip.boundingBox())!
    expect(hiddenBox.y + hiddenBox.height).toBeLessThanOrEqual(0)
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
    const box = (await skip.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(await skip.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2)
    await page.keyboard.press('Enter')
    await expect(page.locator('main')).toBeFocused()
    await expect(page).not.toHaveURL(/#/)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('main') !== null)).toBe(true)
  })
})

test.describe('page titles', () => {
  test('each screen has its own title', async ({ page }) => {
    await page.goto('')
    await expect(page).toHaveTitle('After Hours')
    await page.getByRole('link', { name: 'How to get your Grindr export' }).first().click()
    await expect(page).toHaveTitle('How to get your Grindr export | After Hours')
    await page.goBack()
    await page.getByRole('link', { name: 'Check it yourself' }).click()
    await expect(page).toHaveTitle('Check it yourself | After Hours')
    await page.goBack()
    await page.getByRole('link', { name: 'How every number is counted' }).click()
    await expect(page).toHaveTitle('How every number in After Hours is counted | After Hours')
    await page.goBack()
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    await expect(page.getByTestId('total')).toBeVisible()
    await expect(page).toHaveTitle('Your made-up export | After Hours')
    await page.getByRole('link', { name: 'Check it yourself' }).click()
    await expect(page).toHaveTitle('Check it yourself | After Hours')
    await page.goBack()
    await expect(page).toHaveTitle('Your made-up export | After Hours')
    await page.getByRole('button', { name: 'Clear and close' }).click()
    await expect(page).toHaveTitle('After Hours')
  })
})

plain.describe('page titles on the intro', () => {
  plain.use({ timezoneId: 'UTC' })

  plain('the intro has its own title', async ({ page }) => {
    await intro(page)
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
    await expect(page).toHaveTitle('Your export at a glance | After Hours')
  })
})

test.describe('the Check page heading', () => {
  test.use({ viewport: { width: 1280, height: 700 } })

  const inView = async (page: Page) => {
    const heading = page.getByRole('heading', { level: 1, name: 'Check it yourself' })
    await expect(heading).toBeFocused()
    const box = (await heading.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(700)
  }

  test('is in view and focused when opened from the landing page, the guide, and by Back and Forward', async ({ page }) => {
    await page.goto('')
    await page.locator('.foot').scrollIntoViewIfNeeded()
    await page.getByRole('link', { name: 'Check it yourself' }).click()
    await inView(page)

    await page.goBack()
    await page.evaluate(() => scrollTo(0, 300))
    await page.getByRole('link', { name: 'How to get your Grindr export' }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'How to get your Grindr export' })).toBeFocused()
    await page.locator('.foot').scrollIntoViewIfNeeded()
    await page.getByRole('link', { name: 'Check it yourself' }).click()
    await inView(page)

    await page.goBack()
    await page.goForward()
    await inView(page)
  })

  test('is in view when opened from the Methods page, after the Explorer was scrolled down', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    await expect(page.getByTestId('total')).toBeVisible()
    await page.locator('.foot').scrollIntoViewIfNeeded()
    await page.getByRole('link', { name: 'How every number is counted' }).click()
    await page.locator('.foot').scrollIntoViewIfNeeded()
    await page.getByRole('link', { name: 'Check it yourself' }).click()
    await inView(page)
    await page.goBack()
    await page.goForward()
    await inView(page)
  })
})

plain.describe('intro input', () => {
  plain.use({ timezoneId: 'UTC', hasTouch: true })

  plain('an arrow key that something else already handled does not turn the slide', async ({ page }) => {
    await intro(page)
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
    await page.evaluate(() => {
      document.addEventListener('keydown', (event) => event.preventDefault())
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    })
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
  })

  plain('a cancelled press does not leave a swipe waiting', async ({ page }) => {
    await intro(page)
    const point = (type: string, x: number) =>
      page.evaluate(
        ([kind, clientX]) => {
          const target = document.querySelector('.intro')!
          target.dispatchEvent(new PointerEvent(kind as string, { clientX: clientX as number, clientY: 200, pointerId: 1, bubbles: true }))
        },
        [type, x],
      )
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
    await point('pointerdown', 300)
    await point('pointercancel', 300)
    await point('pointerup', 100)
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
  })

  plain('dragging across text to select it does not turn the slide', async ({ page }) => {
    await intro(page)
    const lede = page.locator('.slide .lede').first()
    const box = (await lede.boundingBox())!
    await page.mouse.move(box.x + 250, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + 2, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()
    expect(await page.evaluate(() => window.getSelection()?.toString().length ?? 0)).toBeGreaterThan(0)
    await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
  })

  plain('a finger swipe over the text still turns the slide', async ({ page }) => {
    await intro(page)
    const cdp = await page.context().newCDPSession(page)
    const box = (await page.locator('.slide .lede').first().boundingBox())!
    const y = box.y + box.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 300, y }] })
    for (let step = 1; step <= 5; step++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 300 - step * 40, y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.getByTestId('intro-step')).toHaveText('2 of 5')
  })
})
