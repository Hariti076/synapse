export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'

export const TOKEN_KEY = 'synapse_access_token'

export const DEMO_CREDENTIALS = {
  email: 'admin@nexora.tech',
  password: 'NexoraDemo!2026',
  organization_slug: 'nexora',
} as const

export const NEXORA_DEMO_PROPOSAL = {
  title: 'Increase Payment API concurrency',
  proposal:
    'Increase Payment API concurrency without updating connection management. Raise worker concurrency to handle Black Friday traffic while keeping the existing connection pool and retry-handler patterns unchanged.',
  service: 'Payment API',
} as const

export const NAV_ITEMS = [
  { to: '/app', label: 'Agent Console', end: true },
  { to: '/app/overview', label: 'Overview' },
  { to: '/app/memories', label: 'Memory Vault' },
  { to: '/app/incidents', label: 'Incident Intelligence' },
  { to: '/app/preflight', label: 'Decision Preflight' },
  { to: '/app/graph', label: 'Knowledge Graph' },
  { to: '/app/handover', label: 'Employee Handover' },
  { to: '/app/learning-lab', label: 'Learning Lab' },
  { to: '/app/settings', label: 'Settings' },
] as const
