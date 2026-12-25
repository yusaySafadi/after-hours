import { expect, test } from './fixtures'
import { test as plain } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

test.use({ timezoneId: 'UTC' })

const demo = async (page: Page) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await expect(page.getByTestId('total')).toBeVisible()
}

// The text of a fact before its question mark, which is the number the person reads.
const shown = (value: Locator) =>
  value.evaluate((element) => {
    let text = ''
    for (const node of element.childNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) break
      text += node.textContent
    }
    return text.trim()
  })

test('the total opens its sum with the number and the conversation count the page shows', async ({ page }) => {
  await demo(page)
  const total = (await page.getByTestId('total').innerText()).trim()
  const conversations = /in ([\d,]+) conversations/.exec(await page.locator('.note').first().innerText())![1]
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText(`${total} messages = the messages in your ${conversations} conversations added up. A duplicate record counts once.`)
})

test('Enter opens it, Escape closes it and puts focus back on the button', async ({ page }) => {
  await demo(page)
  const button = page.getByRole('button', { name: 'How the total is worked out' })
  await button.focus()
  await expect(button).toBeFocused()
  await page.keyboard.press('Shift')
  await expect(button).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('Escape returns focus to the button after the person tabbed into the popover link', async ({ page }) => {
  await demo(page)
  const button = page.getByRole('button', { name: 'How the total is worked out' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.formula-panel:popover-open').getByRole('link', { name: 'How every number is counted' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
  await expect(button).toBeFocused()
})

test('the busiest hour shows its count and the same count as the sentence above the heatmap', async ({ page }) => {
  await demo(page)
  const count = /^([\d,]+) messages? across/.exec(await page.getByTestId('insight-week').locator('.insight-support').innerText())![1]
  await page.getByRole('button', { name: 'How the busiest hour is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toContainText(`${count} messages, added up over every`)
  await expect(panel).toContainText('No other hour')
})

test('each fact of a conversation shows the sum that gives the number on the page', async ({ page }) => {
  await demo(page)
  await page.locator('.conversation-table .open').first().click()
  const facts = page.getByTestId('conversation-detail').locator('dl.facts')
  const value = (name: string) => facts.locator('dt', { hasText: name }).locator('+ dd')

  const size = await shown(value('Messages'))
  await value('Messages').getByRole('button', { name: 'How the conversation size is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`You sent ${size} in this conversation.`)
  await page.keyboard.press('Escape')

  const span = await shown(value('Span'))
  await value('Span').getByRole('button', { name: 'How the conversation span is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`= ${span}`)
  await page.keyboard.press('Escape')

  const first = await page.getByTestId('conversation-detail').getByRole('heading', { level: 3 }).innerText()
  await page.getByTestId('conversation-detail').getByRole('button', { name: 'How the first message is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`${first}.`)
  await page.keyboard.press('Escape')

  const gap = await shown(value('Longest gap'))
  await value('Longest gap').getByRole('button', { name: 'How the longest quiet gap is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  if (gap.startsWith('None')) await expect(panel).toContainText('With one message there is no gap to measure.')
  else await expect(panel).toContainText(`= ${gap}`)
})

test('opening, placing and closing popovers breaks no rule of the build security policy', async ({ page }) => {
  await page.addInitScript(() => {
    ;(window as unknown as { violations: string[] }).violations = []
    document.addEventListener('securitypolicyviolation', (event) => (window as unknown as { violations: string[] }).violations.push(event.violatedDirective))
  })
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await expect(page.locator('.formula-panel:popover-open')).not.toHaveCSS('left', 'auto')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'How the busiest hour is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations)).toEqual([])
})

test('a tap outside closes the popover', async ({ page }) => {
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await page.getByRole('heading', { name: 'Your week' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
})

test('reduced motion changes nothing about the popover, which never animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toBeVisible()
  await expect(panel).toHaveCSS('animation-name', 'none')
  await expect(panel).toHaveCSS('transition-duration', '0s')
})

test('the popover link opens the Methods page and closes the popover', async ({ page }) => {
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await page.locator('.formula-panel:popover-open').getByRole('link', { name: 'How every number is counted' }).click()
  await expect(page.getByRole('heading', { name: 'How every number in After Hours is counted' })).toBeFocused()
  await page.goBack()
  await expect(page.getByTestId('total')).toBeVisible()
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
})

test('turning the screen or resizing the window closes an open popover instead of stranding it', async ({ page }) => {
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 640 })
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  const box = (await page.locator('.formula-panel:popover-open').boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(390)
})

test('a popover taller than the screen stays inside it and scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 160 })
  await demo(page)
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toBeVisible()
  const box = (await panel.boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(160)
  expect(await panel.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  await expect(panel).toHaveCSS('overflow-y', 'auto')
  await panel.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(panel.getByRole('link', { name: 'How every number is counted' })).toBeInViewport()
})

test('a change of height keeps the popover open and beside its button, a change of width closes it', async ({ page }) => {
  await demo(page)
  const button = page.getByRole('button', { name: 'How the total is worked out' })
  await button.click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toBeVisible()
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.width, height: size.height - 80 })
  await page.waitForTimeout(200)
  await expect(panel).toBeVisible()
  await page.evaluate(() => scrollBy(0, 40))
  await page.waitForTimeout(200)
  const anchor = (await button.boundingBox())!
  const box = (await panel.boundingBox())!
  expect(Math.abs(box.y - (anchor.y + anchor.height + 8))).toBeLessThan(2)
  await page.setViewportSize({ width: size.width - 100, height: size.height - 80 })
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a tap opens the popover inside the screen, and a tap elsewhere closes it', async ({ page }) => {
    await demo(page)
    const total = (await page.getByTestId('total').innerText()).trim()
    await page.getByRole('button', { name: 'How the total is worked out' }).tap()
    const panel = page.locator('.formula-panel:popover-open')
    await expect(panel).toContainText(`${total} messages =`)
    const box = (await panel.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
    await page.getByRole('heading', { name: 'Your week' }).tap()
    await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
  })
})

plain('the intro shows the night share sum without leaving the slide', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  const percent = (await page.locator('.figure').innerText()).trim()
  await page.getByRole('button', { name: 'How the night share is worked out' }).click()
  const panel = page.locator('.formula-panel:popover-open')
  await expect(panel).toContainText('messages sent at night (18:00 to 06:00)')
  await expect(panel).toContainText(`= ${percent}`)
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  await page.keyboard.press('Escape')
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
})

plain('a tap outside an open intro popover closes it and stays on the slide', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'How the night share is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toBeVisible()
  await page.locator('.slide .figure').click()
  await expect(page.locator('.formula-panel:popover-open')).toHaveCount(0)
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  await page.locator('.slide .figure').click()
  await expect(page.getByTestId('intro-step')).toHaveText('4 of 5')
})

plain('a drag inside an open intro popover does not swipe the slide', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'How the night share is worked out' }).click()
  const box = (await page.locator('.formula-panel:popover-open').boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width - 5, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 5, y, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
})

plain('the intro total and biggest conversation have a sum too', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  const total = (await page.locator('.figure').innerText()).trim()
  await page.getByRole('button', { name: 'How the total is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`${total} messages =`)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  const size = (await page.locator('.figure').innerText()).trim().replace(' messages', '')
  await page.getByRole('button', { name: 'How the biggest conversation is worked out' }).click()
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`any of your`)
  await expect(page.locator('.formula-panel:popover-open')).toContainText(`conversations: ${size}.`)
})
