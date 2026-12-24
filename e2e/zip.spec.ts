import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { analyze } from '../src/core/analyze'
import { demoExport } from '../src/core/demo'
import { makeZip, MADE_UP_PASSWORD } from '../src/core/zipFixture'

async function zipOnDisk(name = 'made-up-export.zip') {
  const path = join(mkdtempSync(join(tmpdir(), 'after-hours-zip-')), name)
  writeFileSync(path, await makeZip())
  return path
}

async function chooseZip(page: Page, path: string) {
  await page.getByTestId('export-zip').setInputFiles(path)
}

test('opens the encrypted zip with its password and shows the same summary as the demo', async ({ page }) => {
  const expected = analyze(demoExport())
  await page.goto('')
  await chooseZip(page, await zipOnDisk())
  await expect(page.getByTestId('zip-name')).toHaveText('Chosen: made-up-export.zip')
  await page.getByLabel('Zip password').fill(MADE_UP_PASSWORD)
  await page.getByRole('button', { name: 'Open the zip' }).click()

  await expect(page.getByRole('heading', { name: 'Your export', exact: true })).toBeAttached()
  await expect(page.getByTestId('total')).toHaveText(expected.totalMessages.toLocaleString('en-GB'))
  await expect(page.getByText('Skipped while reading')).toHaveCount(0)

  await page.getByRole('button', { name: 'Clear and close' }).click()
  await expect(page.getByTestId('zip-name')).toHaveText('No zip chosen yet.')
  await expect(page.getByLabel('Zip password')).toHaveValue('')
})

test('a wrong password asks again on the same screen and keeps the chosen zip', async ({ page }) => {
  await page.goto('')
  await chooseZip(page, await zipOnDisk())
  await page.getByLabel('Zip password').fill('not-the-made-up-password')
  await page.evaluate(() => {
    const flags = window as unknown as { loadingSeen: boolean }
    flags.loadingSeen = false
    document.querySelector('main section')!.setAttribute('data-kept', 'yes')
    new MutationObserver(() => {
      if (document.querySelector('main')!.textContent!.includes('Counting your nights')) flags.loadingSeen = true
    }).observe(document.querySelector('main')!, { childList: true, subtree: true, characterData: true })
  })
  await page.getByRole('button', { name: 'Open the zip' }).click()

  await expect(page.getByRole('alert')).toHaveText('That password did not open the zip. Check it and try again.')
  await expect(page.locator('main section[data-kept="yes"]')).toHaveCount(1)
  expect(await page.evaluate(() => (window as unknown as { loadingSeen: boolean }).loadingSeen)).toBe(false)
  await expect(page.getByLabel('Zip password')).toBeFocused()
  await expect(page.getByLabel('Zip password')).toHaveValue('')
  await expect(page.getByTestId('zip-name')).toHaveText('Chosen: made-up-export.zip')
  await expect(page.getByText('not-the-made-up-password')).toHaveCount(0)

  await page.getByLabel('Zip password').fill(MADE_UP_PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Your export', exact: true })).toBeAttached()
})

test('names what it expected when the file is not a Grindr export', async ({ page }) => {
  const path = join(mkdtempSync(join(tmpdir(), 'after-hours-zip-')), 'notes.zip')
  writeFileSync(path, 'just some text, not a zip')
  await page.goto('')
  await chooseZip(page, path)
  await page.getByLabel('Zip password').fill('made-up')
  await page.getByRole('button', { name: 'Open the zip' }).click()
  await expect(page.getByRole('alert')).toContainText('chat_report.json')
  await expect(page.getByText('made-up', { exact: true })).toHaveCount(0)
})

test('the zip controls are reachable by keyboard', async ({ page }) => {
  await page.goto('')
  await chooseZip(page, await zipOnDisk())
  await page.getByRole('button', { name: 'Choose a different zip' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Zip password')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Open the zip' })).toBeFocused()
})

test('imports a zip with no foreign request and no policy violation', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  const problems: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && !url.startsWith('blob:') && new URL(url).origin !== origin) foreign.push(url)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`csp violation: ${event.violatedDirective}`)
    })
  })
  await page.goto('')
  await chooseZip(page, await zipOnDisk())
  await page.getByLabel('Zip password').fill(MADE_UP_PASSWORD)
  await page.getByRole('button', { name: 'Open the zip' }).click()
  await expect(page.getByText(/messages sent between/)).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(foreign).toEqual([])
  expect(problems).toEqual([])
})
