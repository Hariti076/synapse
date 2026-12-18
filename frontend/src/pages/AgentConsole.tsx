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
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-heading text-[28px] font-semibold tracking-tight text-espresso md:text-[30px]"
          >
            Agent Console
          </motion.h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
            Assign missions in natural language. The agent selects tools, recalls organizational
            experience, and returns evidence-grounded recommendations.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone="primary">{active.length} active</Badge>
            <Badge>Human approval required</Badge>
            <Badge>No autonomous infrastructure changes</Badge>
          </div>
        </div>
        <NeuralCore
          state={visualState}
          size={96}
          tone="light"
          className="hidden shrink-0 sm:flex"
        />
      </header>

      {error ? (
        <div className="rounded-[8px] border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {/* Primary interaction: mission input */}
      <form onSubmit={onAssign} className="panel space-y-4 p-5 md:p-6">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-espresso">
          <Sparkles size={16} className="text-burgundy" /> Assign mission
        </div>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.map((s) => (
            <button
              key={s.title}
              type="button"
              className="rounded-[8px] border border-border bg-white px-3 py-1.5 text-[12px] font-medium text-muted transition hover:border-burgundy/35 hover:bg-champagne/50 hover:text-burgundy"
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
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-muted">Title</span>
          <input
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-muted">Mission (natural language)</span>
          <textarea
            className="field min-h-[112px] resize-y"
            value={mission}
            onChange={(e) => setMission(e.target.value)}
            required
          />
        </label>
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1.5">
            <span className="text-[13px] font-medium text-muted">Service</span>
            <select
              className="field min-w-[180px]"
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
          <label className="flex h-10 items-center gap-2 text-[13px] text-muted">
            <input
              type="checkbox"
              className="size-4 rounded border-border accent-burgundy"
              checked={memoryEnabled}
              onChange={(e) => setMemoryEnabled(e.target.checked)}
            />
            Memory ON (Hindsight)
          </label>
          <Button type="submit" disabled={busy} className="ml-auto">
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
            {busy ? 'Agent investigating…' : 'Run mission'}
          </Button>
        </div>
      </form>

      <section className="rounded-[10px] border border-dashed border-border bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[13px] font-semibold text-espresso">
              <Radio size={14} className="text-burgundy" />
              Demo event simulator
            </div>
            <p className="mt-1 text-[12px] text-muted">
              Creates a real signed intake and launches an investigation when live CI/CD is unavailable.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['deployment_proposal', 'ci_failure', 'concurrency_risk'] as const).map((s) => (
              <Button
                key={s}
                type="button"
                variant="secondary"
                size="sm"
                disabled={simBusy}
                onClick={() => onSimulate(s)}
              >
                {s.replace(/_/g, ' ')}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-4">
          <h2 className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
            Missions
          </h2>
          <ul className="max-h-[480px] space-y-1.5 overflow-y-auto pr-1">
            {missions.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={cn(
                    'w-full rounded-[8px] border px-3 py-2.5 text-left transition',
                    selectedId === m.id
                      ? 'border-burgundy/30 bg-burgundy/5'
                      : 'border-transparent bg-white hover:border-border',
                  )}
                >
                  <p className="truncate text-[13px] font-medium text-espresso">{m.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {m.status} · {m.risk_level} · {m.tool_call_count} tools
                  </p>
                </button>
              </li>
            ))}
            {!missions.length ? (
              <li className="text-[13px] text-muted">No missions yet. Assign one above.</li>
            ) : null}
          </ul>

          <div className="panel-quiet p-3">
            <p className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Notifications
            </p>
            <ul className="max-h-36 space-y-2 overflow-y-auto text-[12px]">
              {notifications.slice(0, 8).map((n) => (
                <li key={n.id} className="border-b border-border pb-2 last:border-0">
                  <p className="font-medium text-espresso">{n.title}</p>
                  <p className="text-muted">{n.body}</p>
                </li>
              ))}
              {!notifications.length ? <li className="text-muted">None yet</li> : null}
            </ul>
          </div>
        </aside>

        <AnimatePresence mode="wait">
          <motion.section
            key={detail?.id || 'empty'}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="panel space-y-5 p-5 md:p-6"
          >
            {!detail ? (
              <p className="text-sm text-muted">Select a mission to inspect recorded execution.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-[20px] font-semibold tracking-tight text-espresso md:text-[22px]">
                      {detail.title}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{detail.mission}</p>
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
                        className="rounded-md border border-border bg-champagne px-2 py-1 font-mono text-[11px] text-espresso"
                      >
                        {t}
                      </span>
                    ))}
                    {!detail.tools_selected?.length ? (
                      <span className="text-sm text-muted">No tools recorded yet</span>
                    ) : null}
                  </div>
                </Panel>

                <Panel title="Agent activity log">
                  <EventLog events={detail.events || []} />
                </Panel>

                <div className="grid gap-4 md:grid-cols-2">
                  <Panel title="Retrieved memories">
                    <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
                      {(detail.retrieved_memories || []).slice(0, 12).map((m, i) => (
                        <li key={String(m.id || i)} className="rounded-[8px] bg-champagne p-2.5">
                          <span className="text-[13px] font-medium text-espresso">
                            {String(m.title || m.memory_type || 'memory')}
                          </span>
                          <p className="mt-1 line-clamp-3 text-[12px] text-muted">
                            {String(m.text || m.content || '')}
                          </p>
                        </li>
                      ))}
                      {!detail.retrieved_memories?.length ? (
                        <li className="text-muted">None retrieved</li>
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
                              <p className="text-[13px] font-medium text-espresso">{r.title}</p>
                              <Badge tone={claimTone(r.claim_type)}>{r.claim_type}</Badge>
                            </div>
                            <p className="text-[12px] text-muted">
                              {r.severity} — {r.rationale}
                            </p>
                          </div>
                        </li>
                      ))}
                      {(detail.evidence || []).slice(0, 6).map((e, i) => (
                        <li key={`e-${i}`} className="text-[12px] text-muted">
                          Evidence {e.evidence_id}: {e.claim}
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </div>

                <Panel title="Recommendation">
                  <p className="text-[14px] text-espresso">{detail.summary}</p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(detail.recommendations || []).map((r, i) => (
                      <li
                        key={i}
                        className="rounded-[8px] border border-border bg-champagne px-3 py-2.5 text-[13px]"
                      >
                        {r.action}{' '}
                        <span className="text-[12px] text-muted">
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
                  <p className="mb-3 text-[12px] text-muted">
                    Only verified findings are retained to Hindsight — never unverified assumptions.
                  </p>
                  {detail.learning_outcome ? (
                    <div className="rounded-[8px] border border-border bg-champagne p-3 text-sm">
                      <p className="flex items-center gap-2 font-medium text-espresso">
                        <CheckCircle2 size={16} className="text-success" /> Learning recorded
                      </p>
                      <pre className="tech-log mt-2 overflow-x-auto text-[11px] text-muted">
                        {JSON.stringify(detail.learning_outcome, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <textarea
                        className="field min-h-[70px]"
                        value={learnOutcome}
                        onChange={(e) => setLearnOutcome(e.target.value)}
                      />
                      <textarea
                        className="field min-h-[70px]"
                        value={learnNote}
                        onChange={(e) => setLearnNote(e.target.value)}
                      />
                      <label className="flex items-center gap-2 text-[13px] text-muted">
                        <input
                          type="checkbox"
                          className="size-4 accent-burgundy"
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
    <div className="rounded-[8px] border border-border bg-champagne px-3 py-3">
      <p className="flex items-center gap-2 text-[11px] font-medium text-muted">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-[14px] font-semibold text-espresso">{value}</p>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left text-[13px] font-semibold text-espresso"
        onClick={() => setOpen((v) => !v)}
      >
        {title}
        <ChevronDown
          size={16}
          className={cn('text-muted transition', open ? 'rotate-180' : '')}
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
            <div className="rounded-[8px] border border-border bg-white p-3">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function EventLog({ events }: { events: MissionEvent[] }) {
  if (!events.length) {
    return <p className="text-sm text-muted">No recorded execution events.</p>
  }
  return (
    <ol className="tech-log max-h-64 space-y-1.5 overflow-y-auto text-[11px] leading-relaxed">
      {events.map((e) => (
        <li
          key={e.id}
          className={cn(
            'rounded-[6px] border px-2.5 py-2',
            e.success ? 'border-border bg-champagne' : 'border-danger/30 bg-danger/5',
          )}
        >
          <span className="text-muted">#{e.sequence}</span>{' '}
          <span className="font-medium text-espresso">{e.event_type}</span>
          {e.tool_name ? <span className="text-burgundy"> · {e.tool_name}</span> : null}
          <p className="mt-1 whitespace-pre-wrap text-muted">{e.detail}</p>
        </li>
      ))}
    </ol>
  )
}
