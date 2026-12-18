import { test, expect } from '@playwright/test'
import { mkdirSync } from 'fs'
import { join } from 'path'

const out = join(process.cwd(), '..', 'docs', 'ui-redesign-2026', 'warm-luxury-final')
mkdirSync(out, { recursive: true })

const creds = {
  email: 'admin@nexora.tech',
  password: 'NexoraDemo!2026',
  organization_slug: 'nexora',
}

const routes = [
  { name: 'landing', path: '/' },
  { name: 'signin', path: '/signin' },
  { name: 'signup', path: '/signup' },
  { name: 'agent-console', path: '/app' },
  { name: 'overview', path: '/app/overview' },
  { name: 'memories', path: '/app/memories' },
  { name: 'incidents', path: '/app/incidents' },
  { name: 'preflight', path: '/app/preflight' },
  { name: 'graph', path: '/app/graph' },
  { name: 'handover', path: '/app/handover' },
  { name: 'learning-lab', path: '/app/learning-lab' },
  { name: 'settings', path: '/app/settings' },
]

const widths = [1440, 1280, 768, 390] as const

test.describe.configure({ mode: 'serial', timeout: 180_000 })

for (const w of widths) {
  test(`warm luxury all @ ${w}`, async ({ page, request }) => {
    const login = await request.post('http://127.0.0.1:8000/api/auth/login', { data: creds })
    expect(login.ok()).toBeTruthy()
    const { access_token } = await login.json()
    await page.addInitScript((token) => {
      localStorage.setItem('synapse_access_token', token)
    }, access_token)

    await page.setViewportSize({ width: w, height: w <= 390 ? 844 : 900 })

    for (const route of routes) {
      await page.goto(route.path, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(700)
      await page.screenshot({
        path: join(out, `${route.name}-${w}.png`),
        fullPage: false,
      })
    }
  })
}
