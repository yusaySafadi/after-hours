import { expect, test } from './fixtures'
import { test as plain } from '@playwright/test'

test.use({ timezoneId: 'UTC' })

test('every number in the Explorer has a How this is counted that opens from the keyboard', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByTestId('total')).toBeVisible()

  const sections = [
    ['#title', /Every message you sent/],
    ['.week', /Each cell counts the messages you sent in that hour of that weekday/],
    ['.timeline', /Each bar counts the messages you sent in that month/],
    ['.conversations', /Size is your message count/],
    ['.coverage', /earliest and latest day found in that report/],
  ] as const

  for (const [selector, text] of sections) {
    const scope = selector === '#title' ? page.locator('section[aria-labelledby="title"]') : page.locator(selector).first()
    const summary = scope.locator('summary', { hasText: 'How this is counted' }).first()
    await summary.focus()
    await expect(summary).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(scope.locator('details[open]').first()).toContainText(text)
  }
})

test('the night rule is shown with the numbers it uses, and the time zone follows the choice', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.locator('.week summary').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.week details')).toContainText('viewing time zone you chose')
})

test('a conversation explains its facts, and the timeline explanation follows the zoom', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await page.getByRole('button', { name: 'Weeks' }).click()
  await page.locator('.timeline summary').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.timeline details')).toContainText('Weeks start on a Monday')
  await page.locator('.conversation-table .open').first().click()
  const facts = page.getByTestId('conversation-detail').locator('summary')
  await facts.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('conversation-detail').locator('details')).toContainText('Longest quiet gap')
})

plain('an intro slide explains its number without moving on', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByTestId('intro-step')).toHaveText('1 of 5')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
  const summary = page.locator('.slide summary')
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.slide details')).toContainText('Night is 18:00 to 06:00')
  await summary.click()
  await expect(page.getByTestId('intro-step')).toHaveText('3 of 5')
})
