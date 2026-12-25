import { test as plain } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

test.use({ timezoneId: 'UTC' })

// Walks the page with Tab from its start. Every control that can take focus must be reached once, in the order it sits in the page, with a ring you can see.
async function walk(page: Page) {
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    window.scrollTo(0, 0)
  })
  const tabbable = () =>
    page.evaluate(() => {
      const found = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter(
        (el) => el.tabIndex === 0 && el.checkVisibility({ checkVisibilityCSS: true }) && !(el as HTMLButtonElement).disabled && !el.closest('[inert]'),
      )
      found.forEach((el, index) => el.setAttribute('data-stop', String(index)))
      return found.length
    })
  // The landing skyline and the conversation rows arrive from the worker a moment after the page shows.
  let count = await tabbable()
  for (let steady = 0; steady < 3; ) {
    await page.waitForTimeout(200)
    const next = await tabbable()
    steady = next === count ? steady + 1 : 0
    count = next
  }
  expect(count).toBeGreaterThan(3)
  // A click earlier in the test leaves a starting point for Tab in the page, so the walk starts at the skip link, the first stop.
  await page.locator('.skip').focus()
  const seen: string[] = []
  const rings: string[] = []
  for (let step = 0; step < count; step++) {
    if (step > 0) await page.keyboard.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const style = getComputedStyle(el)
      const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40)
      return { index: el.getAttribute('data-stop'), ring: el.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2, label }
    })
    seen.push(stop.index ?? `?${stop.label}`)
    if (!stop.ring && step > 0) rings.push(stop.label)
  }
  expect(seen).toEqual(Array.from({ length: count }, (_, index) => String(index)))
  expect(rings).toEqual([])
  expect(await page.evaluate(() => document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').length)).toBe(0)
}

async function demo(page: Page) {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('landing page', async ({ page }) => {
    await page.goto('')
    await walk(page)
  })

  test('landing page with the zip form open', async ({ page }) => {
    await page.goto('')
    await page.getByText('Open a ZIP file or get folder help').click()
    await walk(page)
  })

  test('export guide, methods and check pages', async ({ page }) => {
    for (const hash of ['#export-guide', '#methods', '#check']) {
      await page.goto('')
      await page.goto(hash)
      await walk(page)
    }
  })

  test('explorer', async ({ page }) => {
    await demo(page)
    await walk(page)
  })

  test('explorer with a busy hour chosen and a conversation open', async ({ page }) => {
    await demo(page)
    await page.getByTestId('cell').and(page.locator('.step-5')).first().click()
    await page.getByRole('region', { name: 'Your conversations' }).locator('[data-open]').first().click()
    await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeFocused()
    await walk(page)
  })

  test('explorer showing the week as a table', async ({ page }) => {
    await demo(page)
    await page.getByRole('button', { name: /table/i }).first().click()
    await walk(page)
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('landing page and explorer', async ({ page }) => {
    await page.goto('')
    await walk(page)
    await demo(page)
    await walk(page)
  })

  test('conversation screen', async ({ page }) => {
    await demo(page)
    await page.getByRole('region', { name: 'Your conversations' }).locator('[data-open]').first().click()
    await expect(page.getByTestId('conversation-detail').getByRole('heading', { level: 3 })).toBeFocused()
    await walk(page)
  })
})

plain.describe('intro', () => {
  plain.use({ timezoneId: 'UTC', viewport: { width: 1280, height: 900 } })

  plain('every slide', async ({ page }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Explore the demo' }).click()
    for (let slide = 0; slide < 5; slide++) {
      await expect(page.getByTestId('intro-step')).toHaveText(`${slide + 1} of 5`)
      await walk(page)
      if (slide < 4) await page.getByRole('button', { name: 'Next' }).click()
    }
  })
})
