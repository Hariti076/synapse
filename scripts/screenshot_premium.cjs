const { chromium, devices } = require('../frontend/node_modules/playwright')
const fs = require('fs')
const path = require('path')

;(async () => {
  const out = path.join(__dirname, '..', 'docs', 'ui-premium', 'screenshots')
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({ headless: true })
  const appPages = [
    ['/app', 'agent-console'],
    ['/app/overview', 'overview'],
    ['/app/memories', 'memories'],
    ['/app/incidents', 'incidents'],
    ['/app/preflight', 'preflight'],
    ['/app/graph', 'graph'],
    ['/app/handover', 'handover'],
    ['/app/learning-lab', 'learning-lab'],
    ['/app/settings', 'settings'],
  ]

  async function shoot(context, suffix) {
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:5173/signin', { waitUntil: 'networkidle' })
    await page.getByLabel(/email/i).fill('admin@nexora.tech')
    await page.getByLabel(/password/i).fill('NexoraDemo!2026')
    await page.getByLabel(/organization/i).fill('nexora')
    await page.getByRole('button', { name: /sign in/i }).click()
    await page.waitForURL(/\/app/, { timeout: 20000 })

    for (const [route, name] of appPages) {
      await page.goto('http://127.0.0.1:5173' + route, {
        waitUntil: 'networkidle',
        timeout: 45000,
      })
      await page.waitForTimeout(800)
      await page.screenshot({
        path: path.join(out, `${name}-${suffix}.png`),
        fullPage: true,
      })
    }
    await page.close()

    const pub = await context.newPage()
    await pub.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
    await pub.screenshot({ path: path.join(out, `landing-${suffix}.png`), fullPage: true })
    await pub.goto('http://127.0.0.1:5173/signin', { waitUntil: 'networkidle' })
    await pub.screenshot({ path: path.join(out, `signin-${suffix}.png`), fullPage: true })
    await pub.close()
  }

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await shoot(desktop, 'desktop')
  await desktop.close()

  const mobile = await browser.newContext({ ...devices['iPhone 13'] })
  await shoot(mobile, 'mobile')
  await mobile.close()

  await browser.close()
  console.log('screenshots_ok', fs.readdirSync(out).length)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
