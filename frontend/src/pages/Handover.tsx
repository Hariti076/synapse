import { useState, type FormEvent } from 'react'
import { Badge, claimTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import type { HandoverResult } from '../lib/types'

export function Handover() {
  const [role, setRole] = useState('engineer')
  const [team, setTeam] = useState('Development')
  const [services, setServices] = useState('Payment API')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<HandoverResult | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const focus = services
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const res = await api.handover({ role, team, focus_services: focus })
      setResult(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Handover failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Employee Handover"
        description="Role-specific briefing grounded in verified memories. Hypotheses stay labeled — never promoted to fact."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 grid gap-4 rounded-xl border border-border bg-surface p-5 md:grid-cols-3"
      >
        <div>
          <Label htmlFor="ho-role">Role</Label>
          <Input id="ho-role" required value={role} onChange={(e) => setRole(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="ho-team">Team</Label>
          <Input id="ho-team" required value={team} onChange={(e) => setTeam(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="ho-svc">Focus services (comma-separated)</Label>
          <Input
            id="ho-svc"
            value={services}
            onChange={(e) => setServices(e.target.value)}
            placeholder="Payment API, Orders"
          />
        </div>
        {error ? (
          <p className="text-sm text-danger md:col-span-3" role="alert">
            {error}
          </p>
        ) : null}
        <div className="md:col-span-3">
          <Button type="submit" disabled={loading}>
            {loading ? <Spinner /> : null}
            Generate handover
          </Button>
        </div>
      </form>

      {result ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-display text-xl font-semibold">
              Handover · {result.role} / {result.team}
            </h2>
            <p className="mt-1 text-xs text-accent">{result.disclaimer}</p>
            {result.hindsight_error ? (
              <p className="mt-2 text-xs text-danger">Hindsight: {result.hindsight_error}</p>
            ) : null}
            <pre className="mt-4 whitespace-pre-wrap font-body text-sm leading-relaxed text-text-muted">
              {result.narrative}
            </pre>
          </div>

          {result.hindsight_reflect ? (
            <div className="rounded-xl border border-accent/25 bg-surface p-5">
              <h3 className="font-display text-lg font-semibold text-accent">Hindsight reflect</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm text-text-muted">
                {result.hindsight_reflect}
              </p>
            </div>
          ) : null}

          <div>
            <h3 className="mb-3 font-display text-lg font-semibold">Evidence cited</h3>
            <ul className="space-y-3">
              {result.evidence.map((e) => (
                <li key={e.id} className="rounded-xl border border-border bg-surface p-4">
                  <div className="mb-2 flex flex-wrap gap-2">
                    <Badge tone="primary">{e.type}</Badge>
                    <Badge tone={claimTone(e.verification_status)}>{e.verification_status}</Badge>
                  </div>
                  <p className="font-medium">{e.title}</p>
                  <p className="mt-1 text-sm text-text-muted">{e.excerpt}</p>
                  <p className="mt-2 text-xs text-text-muted">
                    {[e.service, e.source_ref || e.id].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}
