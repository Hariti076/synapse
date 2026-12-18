import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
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

const CHART_COLORS = ['#762E40', '#B7A18C', '#5C2432', '#E6DCCD', '#292421']

export function Overview() {
  const reduce = useReducedMotion()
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
  if (!data) return <p className="text-muted">No analytics data returned.</p>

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
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className="panel p-4"
          >
            <p className="text-xs uppercase tracking-wide text-muted">{s.label}</p>
            <p className="mt-2 font-heading text-[22px] font-semibold text-espresso">{s.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-4 font-heading text-[18px] font-semibold text-espresso">Memories by type</h2>
          {data.memories_by_type.length === 0 ? (
            <p className="text-sm text-muted">No memory type data yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.memories_by_type}>
                  <CartesianGrid stroke="#DDD2C3" vertical={false} />
                  <XAxis dataKey="type" tick={{ fill: '#6B5E52', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B5E52', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#FFFFFF',
                      border: '1px solid #DDD2C3',
                      borderRadius: 8,
                      color: '#292421',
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
          <h2 className="mb-4 font-heading text-[18px] font-semibold text-espresso">Memory growth</h2>
          {data.memory_growth.length === 0 ? (
            <p className="text-sm text-muted">No growth timeline yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.memory_growth}>
                  <CartesianGrid stroke="#DDD2C3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#6B5E52', fontSize: 10 }}
                    tickFormatter={(v: string) => new Date(v).toLocaleDateString()}
                  />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B5E52', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#FFFFFF',
                      border: '1px solid #DDD2C3',
                      borderRadius: 8,
                      color: '#292421',
                    }}
                    labelFormatter={(v) => new Date(String(v)).toLocaleString()}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#762E40"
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
          <h2 className="mb-4 font-heading text-[18px] font-semibold text-espresso">Recurring failures</h2>
          {data.recurring_failures.length === 0 ? (
            <p className="text-sm text-muted">No recurring failure records.</p>
          ) : (
            <ul className="space-y-3">
              {data.recurring_failures.map((f) => (
                <li key={`${f.title}-${f.service}`} className="border-b border-border/60 pb-3 last:border-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{f.title}</p>
                    {f.severity ? <Badge tone="warning">{f.severity}</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {[f.service, f.team, f.root_cause].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 font-heading text-[18px] font-semibold text-espresso">Recent audit</h2>
          {data.recent_audit.length === 0 ? (
            <p className="text-sm text-muted">No audit events yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recent_audit.map((a, i) => (
                <li key={`${a.action}-${i}`} className="text-sm">
                  <p className="font-medium text-espresso">{a.action}</p>
                  <p className="text-xs text-muted">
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
