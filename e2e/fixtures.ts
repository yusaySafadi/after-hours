import { expect, test as base } from '@playwright/test'

// Most tests are about the Explorer, so the intro is skipped whenever it appears. intro.spec.ts uses the plain test.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addLocatorHandler(page.getByRole('button', { name: 'Skip intro' }), (skip) => skip.click())
    await use(page)
  },
})

export { expect }
