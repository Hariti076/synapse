import { test } from '@playwright/test'
import { mkdirSync } from 'fs'
import { join } from 'path'

const out = join(process.cwd(), '..', 'docs', 'ui-redesign-2026', 'warm-luxury-final')
mkdirSync(out, { recursive: true })

const widths = [1440, 1280, 768, 390] as const

test.describe.configure({ mode: 'serial', timeout: 90_000 })

for (const w of widths) {
  test(`auth pages @ ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w <= 390 ? 844 : 900 })
    for (const route of [
      { name: 'signin', path: '/signin' },
      { name: 'signup', path: '/signup' },
    ]) {
      await page.goto(route.path, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(600)
      await page.screenshot({ path: join(out, `${route.name}-${w}.png`), fullPage: false })
    }
  })
}
