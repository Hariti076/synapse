import { chromium } from 'playwright'
import { mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const out = join(root, 'docs', 'ui-redesign-2026', 'after')
mkdirSync(out, { recursive: true })

const BASE = process.env.UI_BASE || 'http://127.0.0.1:5173'
const API = process.env.API_BASE || 'http://127.0.0.1:8000'
const widths = [1440, 1280, 768, 390]

const creds = {
  email: 'admin@nexora.tech',
  password: 'NexoraDemo!2026',
  organization_slug: 'nexora',
}

async function login(page) {
  const res = await page.request.post(`${API}/api/auth/login`, {
    data: creds,
  })
  if (!res.ok()) throw new Error(`login failed ${res.status()} ${await res.text()}`)
  const body = await res.json()
  await page.addInitScript((token) => {
    localStorage.setItem('synapse_access_token', token)
  }, body.access_token)
}

const routes = [
  { name: 'landing', path: '/', auth: false },
  { name: 'signin', path: '/signin', auth: false },
  { name: 'agent-console', path: '/app', auth: true },
  { name: 'overview', path: '/app/overview', auth: true },
  { name: 'learning-lab', path: '/app/learning-lab', auth: true },
  { name: 'memories', path: '/app/memories', auth: true },
  { name: 'settings', path: '/app/settings', auth: true },
]

const browser = await chromium.launch({ headless: true })
for (const w of widths) {
  const context = await browser.newContext({
    viewport: { width: w, height: w <= 390 ? 844 : 900 },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()
  await login(page)

  for (const route of routes) {
    await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(600)
    const file = join(out, `${route.name}-${w}.png`)
    await page.screenshot({ path: file, fullPage: false })
    console.log('saved', file)
  }
  await context.close()
}
await browser.close()
console.log('done')
