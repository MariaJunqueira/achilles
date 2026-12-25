import { test, expect } from '../fixture.mjs'

test('AC1: an added item shows in the list', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Item').fill('Passport')
  await page.getByRole('button', { name: 'Add' }).click()

  await expect(page.getByRole('listitem')).toHaveText(['Passport'])
  await expect(page.getByRole('listitem')).toBeVisible()
})

test('AC2: adding nothing asks for an item', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add' }).click()

  await expect(page.getByText('Type an item first')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(0)
})
