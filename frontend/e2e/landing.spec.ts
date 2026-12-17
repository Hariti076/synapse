import { expect, test } from '@playwright/test'

test('landing page shows SYNAPSE brand', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('SYNAPSE').first()).toBeVisible()
  await expect(page.getByText(/Never make the same mistake twice/i).first()).toBeVisible()
})
