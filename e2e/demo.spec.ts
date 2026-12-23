import { expect, test } from '@playwright/test'

test('landing, demo, clear and close', async ({ page }) => {
  await page.goto('')
  await expect(page.getByText('Not affiliated with Grindr')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeVisible()
  await expect(page.getByText('Made-up data', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()
  await expect(page.getByText(/messages sent between/)).toBeVisible()

  await page.getByRole('button', { name: 'Clear and close' }).click()
  await expect(page.getByRole('heading', { name: 'Look back at your own nights' })).toBeVisible()
  await expect(page.getByText('Made-up data', { exact: true })).toHaveCount(0)
  const stored = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookies: document.cookie,
    databases: (await indexedDB.databases()).length,
  }))
  expect(stored).toEqual({ local: 0, session: 0, cookies: '', databases: 0 })
})

test('footer links the build commit to the source', async ({ page }) => {
  await page.goto('')
  const link = page.getByTestId('commit')
  await expect(link).toHaveAttribute('href', /^https:\/\/github\.com\/yusaySafadi\/after-hours\/commit\/[0-9a-f]{40}$/)
  const sha = (await link.getAttribute('href'))!.split('/').pop()!
  await expect(link).toHaveText(sha.slice(0, 7))
})

test('demo works from the keyboard', async ({ page }) => {
  await page.goto('')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Open your export' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Try with made-up data' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Clear and close' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Try with made-up data' })).toBeVisible()
})

test('makes no request to another origin and ships the strict policy', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== origin) foreign.push(url)
  })

  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await page.getByRole('button', { name: 'Clear and close' }).click()
  await page.waitForLoadState('networkidle')
  expect(foreign).toEqual([])

  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(policy).toBe(
    "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
  )
})
