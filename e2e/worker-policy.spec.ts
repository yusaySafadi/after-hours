import { expect, test } from './fixtures'

const SINK = 'http://sink.example.test/leak'

test('the worker obeys the page security policy and cannot reach another site', async ({ page }) => {
  let reached = 0
  await page.route('http://sink.example.test/**', (route) => {
    reached++
    return route.fulfill({ status: 200, body: 'ok', headers: { 'access-control-allow-origin': '*' } })
  })
  const workerStarted = page.waitForEvent('worker')
  await page.goto('')
  await page.getByRole('button', { name: 'Try with made-up data' }).click()
  const worker = await workerStarted
  await expect(page.getByText('Made-up data', { exact: true })).toBeVisible()

  // Playwright evaluates this inside the worker itself, so no test-only code exists in the app.
  const outcome = await worker.evaluate(async (url) => {
    const violations: string[] = []
    self.addEventListener('securitypolicyviolation', (event) => violations.push(event.violatedDirective))
    const result = await fetch(url, { mode: 'no-cors' }).then(
      () => 'reached',
      () => 'blocked',
    )
    await new Promise((resolve) => setTimeout(resolve, 100))
    return { result, violations }
  }, SINK)

  expect(outcome.result).toBe('blocked')
  expect(outcome.violations).toContain('connect-src')
  expect(reached).toBe(0)
})
