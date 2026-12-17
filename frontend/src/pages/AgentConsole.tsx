import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Radio,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { api } from '../lib/api'
import type { AgentMission, AgentNotification, MissionEvent } from '../lib/types'
import { agentStateFromMission } from '../lib/design-tokens'
import { Button } from '../components/ui/Button'
import { Badge, claimTone, riskTone } from '../components/ui/Badge'
import { NeuralCore } from '../components/NeuralCore'
import { cn } from '../lib/cn'

const SERVICES = ['Payment API', 'Auth Service', 'Checkout', 'Notifications']

const SUGGESTED = [
  {
    title: 'Investigate concurrency change',
    mission:
      'Assess the risk of increasing Payment API concurrency without updating connection management. Recall relevant incidents and solutions, investigate further if evidence is thin, and recommend next steps with human approval.',
    service: 'Payment API',
  },
  {
    title: 'CI failure: pool smoke test',
    mission:
      'Investigate a CI failure on connection-pool load smoke tests after a concurrency config change. Retrieve prior deployment failures and successful fixes.',
    service: 'Payment API',
  },
  {
    title: 'Pre-deploy risk review',
    mission:
      'Run a memory-first risk review before a production deploy affecting retry handlers and database sessions. Request human approval for any production-impacting recommendation.',
    service: 'Payment API',
  },
]

export function AgentConsole() {
  const reduce = useReducedMotion()
  const [title, setTitle] = useState(SUGGESTED[0].title)
  const [mission, setMission] = useState(SUGGESTED[0].mission)
  const [service, setService] = useState(SUGGESTED[0].service)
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
    'Concurrency increases without pool headroom recreate the known failure mode.',
  )
  const [predictedAccurate, setPredictedAccurate] = useState(true)

  const refresh = useCallback(async () => {
    const [list, notes] = await Promise.all([api.listMissions(), api.listNotifications()])
    setMissions(list)
    setNotifications(notes)
    if (selectedId) {
      setDetail(await api.getMission(selectedId))
    } else if (list[0]) {
      setSelectedId(list[0].id)
      setDetail(await api.getMission(list[0].id))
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

  const visualState = useMemo(
    () => agentStateFromMission(busy ? { status: 'investigating', agent_status: 'planning' } : detail),
    [detail, busy],
  )

  const active = useMemo(
    () =>
      missions.filter((m) =>
        ['queued', 'investigating', 'awaiting_approval', 'planning'].includes(m.status),
      ),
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
      setDetail(await api.getMission(res.mission_id))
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
      setDetail(await api.getMission(detail.id))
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
      setDetail(await api.getMission(detail.id))
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLearnBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <header className="panel relative overflow-hidden px-6 py-8 md:px-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(193,160,172,0.18),transparent_50%)]" />
        <div className="relative grid gap-8 lg:grid-cols-[1.2fr_auto] lg:items-center">
          <div>
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-display text-4xl text-heather md:text-5xl"
            >
              SYNAPSE
            </motion.p>
            <p className="mt-2 max-w-xl text-sm text-decanting md:text-base">
              Assign missions in natural language. The agent selects tools, recalls organizational
              experience, and returns evidence-grounded recommendations — never fabricating progress.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="primary">{active.length} active</Badge>
              <Badge>Human approval required</Badge>
              <Badge>No autonomous infrastructure changes</Badge>
            </div>
          </div>
          <NeuralCore state={visualState} size={180} />
        </div>
      </header>

      {error ? (
        <div className="rounded-[12px] border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={onAssign} className="panel space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-heather">
            <Sparkles size={16} className="text-decanting" /> Assign mission
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED.map((s) => (
              <button
                key={s.title}
                type="button"
                className="rounded-full border border-border px-3 py-1 text-xs text-decanting transition hover:border-decanting hover:text-heather"
                onClick={() => {
                  setTitle(s.title)
                  setMission(s.mission)
                  setService(s.service)
                }}
              >
                {s.title}
              </button>
            ))}
          </div>
          <label className="block space-y-1.5 text-sm">
            <span className="text-decanting">Title</span>
            <input
              className="w-full rounded-[10px] border border-border bg-black/35 px-3 py-2.5 outline-none focus:border-decanting"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-decanting">Mission (natural language)</span>
            <textarea
              className="min-h-[120px] w-full rounded-[10px] border border-border bg-black/35 px-3 py-2.5 outline-none focus:border-decanting"
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              required
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="space-y-1.5 text-sm">
              <span className="text-decanting">Service</span>
              <select
                className="block rounded-[10px] border border-border bg-black/35 px-3 py-2"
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
            <label className="flex items-end gap-2 pb-2 text-sm text-decanting">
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

        <section className="space-y-4 rounded-[12px] border border-dashed border-decanting/45 bg-funkie/25 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-heather">
            <Radio size={16} className="text-decanting" />
            DEMO EVENT SIMULATOR
          </div>
          <p className="text-xs text-decanting">
            Hackathon path when live CI/CD is unavailable. Creates a real signed intake and launches
            an investigation mission.
          </p>
          <div className="flex flex-wrap gap-2">
            {(['deployment_proposal', 'ci_failure', 'concurrency_risk'] as const).map((s) => (
              <Button
                key={s}
                type="button"
                variant="secondary"
                disabled={simBusy}
                onClick={() => onSimulate(s)}
              >
                {s.replace(/_/g, ' ')}
              </Button>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3">
          <h2 className="text-sm font-medium tracking-wide text-decanting uppercase">Missions</h2>
          <ul className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {missions.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={cn(
                    'w-full rounded-[12px] border px-3 py-3 text-left transition',
                    selectedId === m.id
                      ? 'border-decanting/60 bg-heather/10'
                      : 'border-border bg-surface/40 hover:border-decanting/40',
                  )}
                >
                  <p className="truncate text-sm font-medium text-heather">{m.title}</p>
                  <p className="mt-1 text-xs text-decanting">
                    {m.status} · {m.risk_level} · {m.tool_call_count} tools
                  </p>
                </button>
              </li>
            ))}
            {!missions.length ? (
              <li className="text-sm text-decanting">No missions yet. Assign one above.</li>
            ) : null}
          </ul>

          <div className="panel-quiet p-3">
            <p className="mb-2 text-xs font-medium tracking-wide text-moonscape uppercase">
              Notifications
            </p>
            <ul className="max-h-40 space-y-2 overflow-y-auto text-xs">
              {notifications.slice(0, 8).map((n) => (
                <li key={n.id} className="border-b border-border/40 pb-2 last:border-0">
                  <p className="font-medium text-heather">{n.title}</p>
                  <p className="text-decanting">{n.body}</p>
                </li>
              ))}
              {!notifications.length ? <li className="text-decanting">None yet</li> : null}
            </ul>
          </div>
        </aside>

        <AnimatePresence mode="wait">
          <motion.section
            key={detail?.id || 'empty'}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="panel space-y-5 p-5"
          >
            {!detail ? (
              <p className="text-sm text-decanting">Select a mission to inspect recorded execution.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl text-heather md:text-3xl">{detail.title}</h2>
                    <p className="mt-1 text-sm text-decanting">{detail.mission}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone="primary">{detail.status}</Badge>
                    <Badge>agent: {detail.agent_status}</Badge>
                    <Badge tone={riskTone(detail.risk_level)}>risk: {detail.risk_level}</Badge>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Stat label="Rounds" value={String(detail.round_count ?? 0)} />
                  <Stat
                    icon={<Wrench size={14} />}
                    label="Tool calls"
                    value={String(detail.tool_call_count ?? 0)}
                  />
                  <Stat
                    icon={<Shield size={14} />}
                    label="Approval"
                    value={detail.approval_status}
                  />
                </div>

                <Panel title="Tools selected by the agent">
                  <div className="flex flex-wrap gap-2">
                    {(detail.tools_selected || []).map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-border bg-black/30 px-2 py-1 font-mono text-xs text-heather"
                      >
                        {t}
                      </span>
                    ))}
                    {!detail.tools_selected?.length ? (
                      <span className="text-sm text-decanting">No tools recorded yet</span>
                    ) : null}
                  </div>
                </Panel>

                <Panel title="Recorded tool execution timeline">
                  <EventLog events={detail.events || []} />
                </Panel>

                <div className="grid gap-4 md:grid-cols-2">
                  <Panel title="Retrieved memories">
                    <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
                      {(detail.retrieved_memories || []).slice(0, 12).map((m, i) => (
                        <li key={String(m.id || i)} className="rounded-[10px] bg-black/30 p-2">
                          <span className="text-heather">
                            {String(m.title || m.memory_type || 'memory')}
                          </span>
                          <p className="mt-1 line-clamp-3 text-xs text-decanting">
                            {String(m.text || m.content || '')}
                          </p>
                        </li>
                      ))}
                      {!detail.retrieved_memories?.length ? (
                        <li className="text-decanting">None retrieved</li>
                      ) : null}
                    </ul>
                  </Panel>
                  <Panel title="Evidence & risks">
                    <ul className="space-y-2 text-sm">
                      {(detail.risks || []).map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-heather">{r.title}</p>
                              <Badge tone={claimTone(r.claim_type)}>{r.claim_type}</Badge>
                            </div>
                            <p className="text-xs text-decanting">
                              {r.severity} — {r.rationale}
                            </p>
                          </div>
                        </li>
                      ))}
                      {(detail.evidence || []).slice(0, 6).map((e, i) => (
                        <li key={`e-${i}`} className="text-xs text-decanting">
                          Evidence {e.evidence_id}: {e.claim}
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </div>

                <Panel title="Recommendation">
                  <p className="text-sm text-heather">{detail.summary}</p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(detail.recommendations || []).map((r, i) => (
                      <li key={i} className="rounded-[10px] border border-border bg-black/25 px-3 py-2">
                        {r.action}{' '}
                        <span className="text-xs text-decanting">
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
                  <p className="mb-3 text-xs text-decanting">
                    Only verified findings are retained to Hindsight — never unverified assumptions.
                  </p>
                  {detail.learning_outcome ? (
                    <div className="rounded-[10px] border border-border bg-black/30 p-3 text-sm">
                      <p className="flex items-center gap-2 text-heather">
                        <CheckCircle2 size={16} /> Learning recorded
                      </p>
                      <pre className="mt-2 overflow-x-auto text-xs text-decanting">
                        {JSON.stringify(detail.learning_outcome, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <textarea
                        className="min-h-[70px] w-full rounded-[10px] border border-border bg-black/35 px-3 py-2 text-sm"
                        value={learnOutcome}
                        onChange={(e) => setLearnOutcome(e.target.value)}
                      />
                      <textarea
                        className="min-h-[70px] w-full rounded-[10px] border border-border bg-black/35 px-3 py-2 text-sm"
                        value={learnNote}
                        onChange={(e) => setLearnNote(e.target.value)}
                      />
                      <label className="flex items-center gap-2 text-sm text-decanting">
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
          </motion.section>
        </AnimatePresence>
      </div>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
}: {
  icon?: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-[12px] border border-border bg-black/25 px-3 py-3">
      <p className="flex items-center gap-2 text-xs text-decanting">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-heather">{value}</p>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left text-sm font-medium text-heather"
        onClick={() => setOpen((v) => !v)}
      >
        {title}
        <ChevronDown
          size={16}
          className={cn('text-decanting transition', open ? 'rotate-180' : '')}
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-[12px] border border-border bg-black/20 p-3">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function EventLog({ events }: { events: MissionEvent[] }) {
  if (!events.length) {
    return <p className="text-sm text-decanting">No recorded execution events.</p>
  }
  return (
    <ol className="max-h-64 space-y-2 overflow-y-auto font-mono text-xs">
      {events.map((e) => (
        <li
          key={e.id}
          className={cn(
            'rounded-[10px] border px-2 py-2',
            e.success ? 'border-border/80 bg-black/25' : 'border-danger/40 bg-danger/10',
          )}
        >
          <span className="text-decanting">#{e.sequence}</span>{' '}
          <span className="text-heather">{e.event_type}</span>
          {e.tool_name ? <span className="text-moonscape"> · {e.tool_name}</span> : null}
          <p className="mt-1 whitespace-pre-wrap text-decanting">{e.detail}</p>
        </li>
      ))}
    </ol>
  )
}
