import { expect, test } from './fixtures'

const SINK = 'http://sink.example.test/leak'

test('the worker obeys the page security policy and cannot reach another site', async ({ page }) => {
  let reached = 0
  await page.route('http://sink.example.test/**', (route) => {
    reached++
    return route.fulfill({ status: 200, body: 'ok', headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto('')
  // The landing page starts a short-lived worker for the skyline, so wait until that one has answered.
  await expect(page.getByRole('slider')).toBeVisible()
  const workerStarted = page.waitForEvent('worker')
  await page.getByRole('button', { name: 'Explore the demo' }).click()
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

test('the page cannot start a same-origin script as a worker, which would run with no policy', async ({ page }) => {
  await page.goto('')
  const outcome = await page.evaluate(async () => {
    const script = document.querySelector<HTMLScriptElement>('script[type="module"]')!.src
    const violations: string[] = []
    document.addEventListener('securitypolicyviolation', (event) => violations.push(event.violatedDirective))
    const failed = await new Promise<boolean>((resolve) => {
      const worker = new Worker(script, { type: 'module' })
      worker.onerror = () => resolve(true)
      setTimeout(() => resolve(false), 1500)
    })
    return { failed, violations }
  })

  expect(outcome.violations.some((directive) => directive.startsWith('worker-src'))).toBe(true)
  expect(outcome.failed).toBe(true)
})
