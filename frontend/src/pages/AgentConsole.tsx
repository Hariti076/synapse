import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  Radio,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { api } from '../lib/api'
import type { AgentMission, AgentNotification, MissionEvent } from '../lib/types'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { cn } from '../lib/cn'

const SERVICES = ['Payment API', 'Auth Service', 'Checkout', 'Notifications']

export function AgentConsole() {
  const [title, setTitle] = useState('Investigate concurrency change')
  const [mission, setMission] = useState(
    'Assess the risk of increasing Payment API concurrency without updating connection management. Recall relevant incidents and solutions, investigate further if evidence is thin, and recommend next steps with human approval.',
  )
  const [service, setService] = useState('Payment API')
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [missions, setMissions] = useState<AgentMission[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<AgentMission | null>(null)
  const [notifications, setNotifications] = useState<AgentNotification[]>([])
  const [busy, setBusy] = useState(false)
  const [simBusy, setSimBusy] = useState(false)
  const [learnBusy, setLearnBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [learnOutcome, setLearnOutcome] = useState(
    'Deploy caused connection pool exhaustion under peak load; rollback required.',
  )
  const [learnNote, setLearnNote] = useState(
    'Concurrency increases without pool headroom recreate the 2024 Black Friday failure mode.',
  )
  const [predictedAccurate, setPredictedAccurate] = useState(true)

  const refresh = useCallback(async () => {
    const [list, notes] = await Promise.all([
      api.listMissions(),
      api.listNotifications(),
    ])
    setMissions(list)
    setNotifications(notes)
    if (selectedId) {
      const d = await api.getMission(selectedId)
      setDetail(d)
    } else if (list[0]) {
      setSelectedId(list[0].id)
      const d = await api.getMission(list[0].id)
      setDetail(d)
    }
  }, [selectedId])

  useEffect(() => {
    refresh().catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedId) return
    api
      .getMission(selectedId)
      .then(setDetail)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [selectedId])

  const active = useMemo(
    () => missions.filter((m) => ['queued', 'investigating', 'awaiting_approval', 'planning'].includes(m.status)),
    [missions],
  )

  async function onAssign(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const created = await api.createMission({
        title,
        mission,
        service,
        memory_enabled: memoryEnabled,
        run_immediately: true,
      })
      setSelectedId(created.id)
      setDetail(created)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function onSimulate(scenario: string) {
    setSimBusy(true)
    setError(null)
    try {
      const res = await api.simulateEvent({ scenario, service })
      setSelectedId(res.mission_id)
      await refresh()
      const d = await api.getMission(res.mission_id)
      setDetail(d)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSimBusy(false)
    }
  }

  async function onApprove(status: string) {
    if (!detail) return
    setBusy(true)
    try {
      await api.approveMission(detail.id, { status })
      await refresh()
      const d = await api.getMission(detail.id)
      setDetail(d)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function onLearn() {
    if (!detail) return
    setLearnBusy(true)
    setError(null)
    try {
      await api.missionLearn(detail.id, {
        actual_outcome: learnOutcome,
        predicted_accurate: predictedAccurate,
        what_was_learned: learnNote,
        verified: true,
        retain_to_hindsight: true,
      })
      const d = await api.getMission(detail.id)
      setDetail(d)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLearnBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-plum/40 via-bg to-wine/20 px-6 py-8 md:px-10">
        <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(ellipse_at_20%_20%,rgba(100,36,68,0.45),transparent_55%)]" />
        <div className="relative">
          <p className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
            SYNAPSE
          </p>
          <p className="mt-2 max-w-2xl text-sm text-mist/80 md:text-base">
            Memory-first agent console. Assign a mission in natural language — the agent selects
            tools, recalls organizational experience, and returns evidence-grounded recommendations.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="primary">{active.length} active</Badge>
            <Badge tone="muted">Human approval required for production</Badge>
            <Badge tone="muted">No autonomous infrastructure changes</Badge>
          </div>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <form
          onSubmit={onAssign}
          className="space-y-4 rounded-2xl border border-border bg-surface/60 p-5 backdrop-blur"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-mist">
            <Bot size={18} className="text-wine" /> Assign mission
          </div>
          <label className="block space-y-1.5 text-sm">
            <span className="text-text-muted">Title</span>
            <input
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-text outline-none focus:border-wine"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-text-muted">Mission (natural language)</span>
            <textarea
              className="min-h-[120px] w-full rounded-lg border border-border bg-bg px-3 py-2 text-text outline-none focus:border-wine"
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              required
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="space-y-1.5 text-sm">
              <span className="text-text-muted">Service</span>
              <select
                className="block rounded-lg border border-border bg-bg px-3 py-2"
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                {SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm text-text-muted">
              <input
                type="checkbox"
                checked={memoryEnabled}
                onChange={(e) => setMemoryEnabled(e.target.checked)}
              />
              Memory ON (Hindsight)
            </label>
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
            {busy ? 'Agent investigating…' : 'Run mission'}
          </Button>
        </form>

        <section className="space-y-4 rounded-2xl border border-dashed border-wine/50 bg-plum/20 p-5">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Radio size={18} className="text-wine" />
            DEMO EVENT SIMULATOR
          </div>
          <p className="text-xs text-text-muted">
            Hackathon demo path when live CI/CD webhooks are unavailable. Creates a real signed
            event intake and launches an agent mission.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={simBusy}
              onClick={() => onSimulate('deployment_proposal')}
            >
              Deployment proposal
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={simBusy}
              onClick={() => onSimulate('ci_failure')}
            >
              CI failure
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={simBusy}
              onClick={() => onSimulate('concurrency_risk')}
            >
              Concurrency risk
            </Button>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3">
          <h2 className="text-sm font-medium text-mist">Missions</h2>
          <ul className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {missions.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={cn(
                    'w-full rounded-xl border px-3 py-3 text-left transition',
                    selectedId === m.id
                      ? 'border-wine bg-wine/20'
                      : 'border-border bg-surface/40 hover:border-wine/40',
                  )}
                >
                  <p className="truncate text-sm font-medium">{m.title}</p>
                  <p className="mt-1 text-xs text-text-muted">
                    {m.status} · {m.risk_level} · {m.tool_call_count} tools
                  </p>
                </button>
              </li>
            ))}
            {!missions.length && (
              <li className="text-sm text-text-muted">No missions yet. Assign one above.</li>
            )}
          </ul>

          <div className="rounded-xl border border-border bg-surface/40 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">
              Notifications
            </p>
            <ul className="max-h-40 space-y-2 overflow-y-auto text-xs">
              {notifications.slice(0, 8).map((n) => (
                <li key={n.id} className="border-b border-border/50 pb-2 last:border-0">
                  <p className="font-medium text-mist">{n.title}</p>
                  <p className="text-text-muted">{n.body}</p>
                </li>
              ))}
              {!notifications.length && <li className="text-text-muted">None yet</li>}
            </ul>
          </div>
        </aside>

        <section className="space-y-5 rounded-2xl border border-border bg-surface/50 p-5">
          {!detail ? (
            <p className="text-sm text-text-muted">Select a mission to inspect live execution.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl text-white">{detail.title}</h2>
                  <p className="mt-1 text-sm text-text-muted">{detail.mission}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="primary">status: {detail.status}</Badge>
                  <Badge tone="muted">agent: {detail.agent_status}</Badge>
                  <Badge tone="warning">risk: {detail.risk_level}</Badge>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Stat
                  icon={<Activity size={16} />}
                  label="Rounds"
                  value={String(detail.round_count ?? 0)}
                />
                <Stat
                  icon={<Wrench size={16} />}
                  label="Tool calls"
                  value={String(detail.tool_call_count ?? 0)}
                />
                <Stat
                  icon={<Shield size={16} />}
                  label="Approval"
                  value={detail.approval_status}
                />
              </div>

              <Panel title="Selected tools">
                <div className="flex flex-wrap gap-2">
                  {(detail.tools_selected || []).map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-border bg-bg px-2 py-1 font-mono text-xs text-mist"
                    >
                      {t}
                    </span>
                  ))}
                  {!detail.tools_selected?.length && (
                    <span className="text-sm text-text-muted">No tools recorded yet</span>
                  )}
                </div>
              </Panel>

              <Panel title="Tool execution log (observable events)">
                <EventLog events={detail.events || []} />
              </Panel>

              <div className="grid gap-4 md:grid-cols-2">
                <Panel title="Retrieved memories">
                  <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
                    {(detail.retrieved_memories || []).slice(0, 12).map((m, i) => (
                      <li key={String(m.id || i)} className="rounded-lg bg-bg/60 p-2 text-text-muted">
                        <span className="text-mist">{String(m.title || m.memory_type || 'memory')}</span>
                        <p className="mt-1 line-clamp-3 text-xs">
                          {String(m.text || m.content || '')}
                        </p>
                      </li>
                    ))}
                    {!detail.retrieved_memories?.length && (
                      <li className="text-text-muted">None retrieved</li>
                    )}
                  </ul>
                </Panel>
                <Panel title="Evidence & risks">
                  <ul className="space-y-2 text-sm">
                    {(detail.risks || []).map((r, i) => (
                      <li key={i} className="flex gap-2">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-wine" />
                        <div>
                          <p className="text-mist">{r.title}</p>
                          <p className="text-xs text-text-muted">
                            {r.severity} · {r.claim_type} — {r.rationale}
                          </p>
                        </div>
                      </li>
                    ))}
                    {(detail.evidence || []).slice(0, 6).map((e, i) => (
                      <li key={`e-${i}`} className="text-xs text-text-muted">
                        Evidence {e.evidence_id}: {e.claim}
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>

              <Panel title="Recommendation">
                <p className="text-sm text-mist">{detail.summary}</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {(detail.recommendations || []).map((r, i) => (
                    <li key={i} className="rounded-lg border border-border bg-bg/50 px-3 py-2">
                      {r.action}{' '}
                      <span className="text-xs text-text-muted">
                        ({r.priority}
                        {r.requires_human_approval ? ' · human approval' : ''})
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button type="button" disabled={busy} onClick={() => onApprove('approved')}>
                    Approve recommendation
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => onApprove('rejected')}
                  >
                    Reject
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => onApprove('needs_more_evidence')}
                  >
                    Needs more evidence
                  </Button>
                </div>
              </Panel>

              <Panel title="Verified learning outcome">
                <p className="mb-3 text-xs text-text-muted">
                  Compare predicted risks with actual outcomes. Only verified findings are retained
                  to Hindsight — never unverified assumptions.
                </p>
                {detail.learning_outcome ? (
                  <div className="rounded-lg border border-border bg-bg/50 p-3 text-sm">
                    <p className="flex items-center gap-2 text-mist">
                      <CheckCircle2 size={16} /> Learning recorded
                    </p>
                    <pre className="mt-2 overflow-x-auto text-xs text-text-muted">
                      {JSON.stringify(detail.learning_outcome, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <textarea
                      className="min-h-[70px] w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm"
                      value={learnOutcome}
                      onChange={(e) => setLearnOutcome(e.target.value)}
                      placeholder="Actual outcome"
                    />
                    <textarea
                      className="min-h-[70px] w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm"
                      value={learnNote}
                      onChange={(e) => setLearnNote(e.target.value)}
                      placeholder="What was learned"
                    />
                    <label className="flex items-center gap-2 text-sm text-text-muted">
                      <input
                        type="checkbox"
                        checked={predictedAccurate}
                        onChange={(e) => setPredictedAccurate(e.target.checked)}
                      />
                      Prediction was accurate
                    </label>
                    <Button type="button" disabled={learnBusy} onClick={onLearn}>
                      {learnBusy ? 'Retaining…' : 'Record verified learning'}
                    </Button>
                  </div>
                )}
              </Panel>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-border bg-bg/40 px-3 py-3">
      <p className="flex items-center gap-2 text-xs text-text-muted">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-mist">{value}</p>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-mist">{title}</h3>
      <div className="rounded-xl border border-border bg-bg/30 p-3">{children}</div>
    </div>
  )
}

function EventLog({ events }: { events: MissionEvent[] }) {
  if (!events.length) {
    return <p className="text-sm text-text-muted">No execution events yet.</p>
  }
  return (
    <ol className="max-h-64 space-y-2 overflow-y-auto font-mono text-xs">
      {events.map((e) => (
        <li
          key={e.id}
          className={cn(
            'rounded-lg border px-2 py-2',
            e.success ? 'border-border/80 bg-bg/50' : 'border-danger/40 bg-danger/10',
          )}
        >
          <span className="text-wine">#{e.sequence}</span>{' '}
          <span className="text-mist">{e.event_type}</span>
          {e.tool_name ? <span className="text-text-muted"> · {e.tool_name}</span> : null}
          <p className="mt-1 whitespace-pre-wrap text-text-muted">{e.detail}</p>
        </li>
      ))}
    </ol>
  )
}
