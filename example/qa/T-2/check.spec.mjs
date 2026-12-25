import { test, expect } from '../fixture.mjs'

test('AC1: a ticked item is still ticked after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Item').fill('Passport')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('checkbox', { name: 'Passport' }).check()

  await page.reload()

  await expect(page.getByRole('checkbox', { name: 'Passport' })).toBeChecked()
})
