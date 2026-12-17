import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, ApiError } from '../lib/api'
import type { OverviewAnalytics } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { PageLoader } from '../components/ui/Spinner'
import { Badge } from '../components/ui/Badge'

const CHART_COLORS = ['#C1A0AC', '#F0D9E4', '#806C79', '#4A3F4B', '#E08A8A']

export function Overview() {
  const [data, setData] = useState<OverviewAnalytics | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const overview = await api.overview()
        if (!cancelled) setData(overview)
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.detail : 'Failed to load overview')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <PageLoader label="Loading overview…" />
  if (error) return <p className="text-danger" role="alert">{error}</p>
  if (!data) return <p className="text-decanting">No analytics data returned.</p>

  const usefulness =
    data.recommendation_usefulness_rate == null
      ? '—'
      : `${Math.round(data.recommendation_usefulness_rate * 100)}%`

  const stats = [
    { label: 'Memories', value: data.memory_count },
    { label: 'Retained in Hindsight', value: data.retained_in_hindsight },
    { label: 'Assessments', value: data.assessments },
    { label: 'Pending approvals', value: data.pending_approvals },
    { label: 'Outcomes', value: data.outcomes },
    { label: 'Useful recommendations', value: usefulness },
  ]

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Live organizational memory and decision metrics from your SYNAPSE API — no fabricated numbers."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className="panel p-4">
            <p className="text-xs uppercase tracking-wide text-decanting">{s.label}</p>
            <p className="mt-2 font-display text-2xl font-semibold text-heather">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Memories by type</h2>
          {data.memories_by_type.length === 0 ? (
            <p className="text-sm text-decanting">No memory type data yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.memories_by_type}>
                  <CartesianGrid stroke="rgba(118,199,165,0.12)" vertical={false} />
                  <XAxis dataKey="type" tick={{ fill: '#C1A0AC', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#C1A0AC', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#10251D',
                      border: '1px solid rgba(118,199,165,0.18)',
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {data.memories_by_type.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Memory growth</h2>
          {data.memory_growth.length === 0 ? (
            <p className="text-sm text-decanting">No growth timeline yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.memory_growth}>
                  <CartesianGrid stroke="rgba(118,199,165,0.12)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#C1A0AC', fontSize: 10 }}
                    tickFormatter={(v: string) => new Date(v).toLocaleDateString()}
                  />
                  <YAxis allowDecimals={false} tick={{ fill: '#C1A0AC', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#10251D',
                      border: '1px solid rgba(118,199,165,0.18)',
                      borderRadius: 8,
                    }}
                    labelFormatter={(v) => new Date(String(v)).toLocaleString()}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#C1A0AC"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Recurring failures</h2>
          {data.recurring_failures.length === 0 ? (
            <p className="text-sm text-decanting">No recurring failure records.</p>
          ) : (
            <ul className="space-y-3">
              {data.recurring_failures.map((f) => (
                <li key={`${f.title}-${f.service}`} className="border-b border-border/60 pb-3 last:border-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{f.title}</p>
                    {f.severity ? <Badge tone="warning">{f.severity}</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-decanting">
                    {[f.service, f.team, f.root_cause].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Recent audit</h2>
          {data.recent_audit.length === 0 ? (
            <p className="text-sm text-decanting">No audit events yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recent_audit.map((a, i) => (
                <li key={`${a.action}-${i}`} className="text-sm">
                  <p className="font-medium text-heather">{a.action}</p>
                  <p className="text-xs text-decanting">
                    {a.detail || a.entity_type || '—'} ·{' '}
                    {a.created_at ? new Date(a.created_at).toLocaleString() : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
