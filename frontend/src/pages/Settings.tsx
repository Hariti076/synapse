import { useEffect, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import type { HealthStatus, IntegrationStatus } from '../lib/types'

export function Settings() {
  const [data, setData] = useState<IntegrationStatus | null>(null)
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [integrations, h] = await Promise.all([api.integrations(), api.health()])
        if (!cancelled) {
          setData(integrations)
          setHealth(h)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.detail : 'Failed to load settings')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    )
  }

  const hs = data?.hindsight
  const groq = data?.groq

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings & Integrations"
        description="API keys stay on the backend only. This page reports actual connection status — never a silent mock."
      />

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <IntegrationCard
          title="Vectorize Hindsight"
          connected={Boolean(hs?.connected)}
          configured={Boolean(hs?.configured)}
          details={[
            `Mode: ${hs?.mode ?? 'unknown'}`,
            `Base URL: ${hs?.base_url ?? '—'}`,
            `Bank: ${data?.bank_id ?? hs?.bank_id ?? '—'}`,
            hs?.api_version ? `API version: ${hs.api_version}` : null,
            hs?.message ?? null,
            hs?.last_error ? `Last error: ${hs.last_error}` : null,
          ].filter(Boolean) as string[]}
        />
        <IntegrationCard
          title="GroqCloud"
          connected={Boolean(groq?.configured)}
          configured={Boolean(groq?.configured)}
          details={[
            `Model: ${groq?.model ?? '—'}`,
            `Base URL: ${groq?.base_url ?? '—'}`,
            groq?.message ?? null,
          ].filter(Boolean) as string[]}
        />
      </div>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-display text-xl">Health</h2>
        <p className="mt-2 text-sm text-text-muted">
          Service: {health?.service ?? '—'} · Status: {health?.status ?? '—'} · Hindsight connected:{' '}
          {String(health?.hindsight_connected)} · Groq configured: {String(health?.groq_configured)}
        </p>
        <p className="mt-4 text-sm text-text-muted">
          Environment: {data?.env ?? '—'} · Keys location: {data?.notes?.api_keys_location}
        </p>
        <p className="mt-2 text-sm text-text-muted">Band AI Desktop: {data?.notes?.band_ai_desktop}</p>
        <p className="mt-2 text-sm text-text-muted">Credentials: {data?.notes?.credentials_guide}</p>
      </section>
    </div>
  )
}

function IntegrationCard({
  title,
  connected,
  configured,
  details,
}: {
  title: string
  connected: boolean
  configured: boolean
  details: string[]
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl">{title}</h2>
        <Badge tone={connected ? 'success' : configured ? 'warning' : 'danger'}>
          {connected ? 'Connected' : configured ? 'Configured · unreachable' : 'Not configured'}
        </Badge>
      </div>
      <ul className="mt-4 space-y-2 text-sm text-text-muted">
        {details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </div>
  )
}
