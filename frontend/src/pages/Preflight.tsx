import { useEffect, useState, type FormEvent } from 'react'
import { AssessmentPanel } from '../components/AssessmentPanel'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import { NEXORA_DEMO_PROPOSAL } from '../lib/constants'
import type { AnalysisResult, Assessment, OutcomeResponse } from '../lib/types'

export function Preflight() {
  const [title, setTitle] = useState<string>(NEXORA_DEMO_PROPOSAL.title)
  const [proposal, setProposal] = useState<string>(NEXORA_DEMO_PROPOSAL.proposal)
  const [service, setService] = useState<string>(NEXORA_DEMO_PROPOSAL.service)
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [history, setHistory] = useState<Assessment[]>([])
  const [approvalNote, setApprovalNote] = useState('')
  const [approvalBusy, setApprovalBusy] = useState(false)
  const [outcomeBusy, setOutcomeBusy] = useState(false)
  const [outcomeMsg, setOutcomeMsg] = useState<string | null>(null)
  const [outcomeForm, setOutcomeForm] = useState({
    title: 'Retry-handler connection leak confirmed',
    outcome:
      'After preflight, we found the retry handler left DB connections unclosed under error paths. Concurrency increase was blocked until the leak was fixed and load-tested.',
    correction_notes: 'Retain learning: always audit retry/finally paths before raising concurrency.',
    was_recommendation_useful: true,
    retain_to_hindsight: true,
  })

  const loadHistory = async () => {
    try {
      const rows = await api.listPreflights()
      setHistory(rows)
    } catch {
      /* non-blocking */
    }
  }

  useEffect(() => {
    void loadHistory()
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setOutcomeMsg(null)
    try {
      const analysis = await api.runPreflight({
        title,
        proposal,
        service,
        memory_enabled: memoryEnabled,
      })
      setResult(analysis)
      await loadHistory()
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Preflight failed')
    } finally {
      setLoading(false)
    }
  }

  const assessmentId = result?.assessment_id

  const approve = async (status: 'approved' | 'rejected' | 'needs_more_evidence') => {
    if (!assessmentId) return
    setApprovalBusy(true)
    setError(null)
    try {
      const res = await api.approvePreflight(assessmentId, {
        status,
        note: approvalNote || undefined,
      })
      setResult((prev) =>
        prev ? { ...prev, approval_status: res.approval_status } : prev,
      )
      await loadHistory()
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Approval failed')
    } finally {
      setApprovalBusy(false)
    }
  }

  const submitOutcome = async (e: FormEvent) => {
    e.preventDefault()
    setOutcomeBusy(true)
    setOutcomeMsg(null)
    setError(null)
    try {
      const res: OutcomeResponse = await api.submitOutcome({
        assessment_id: assessmentId,
        title: outcomeForm.title,
        outcome: outcomeForm.outcome,
        correction_notes: outcomeForm.correction_notes,
        was_recommendation_useful: outcomeForm.was_recommendation_useful,
        verified: true,
        retain_to_hindsight: outcomeForm.retain_to_hindsight,
        service,
        team: 'Development',
      })
      setOutcomeMsg(
        `${res.message}${res.retained_in_hindsight ? ' (retained in Hindsight)' : res.hindsight_error ? ` — Hindsight: ${res.hindsight_error}` : ' (stored locally)'}`,
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Outcome submit failed')
    } finally {
      setOutcomeBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Decision Preflight"
        description="Default Nexora demo: raise Payment API concurrency without updating connection management. Evidence-linked risks, checklist, and human approval — never auto-execute."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-4 rounded-xl border border-border bg-surface p-5"
      >
        <div>
          <Label htmlFor="pf-title">Title</Label>
          <Input id="pf-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="pf-service">Service</Label>
          <Input
            id="pf-service"
            required
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="pf-proposal">Proposal</Label>
          <Textarea
            id="pf-proposal"
            required
            rows={5}
            value={proposal}
            onChange={(e) => setProposal(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => setMemoryEnabled(e.target.checked)}
          />
          Memory enabled
        </label>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={loading}>
          {loading ? <Spinner /> : null}
          {loading ? 'Running preflight…' : 'Run preflight'}
        </Button>
      </form>

      {result ? (
        <div className="space-y-8">
          <AssessmentPanel result={result} title="Preflight assessment" />

          <section className="rounded-xl border border-accent/30 bg-surface p-5">
            <h3 className="font-display text-xl font-semibold">Human approval</h3>
            <p className="mt-1 text-sm text-text-muted">
              Status:{' '}
              <Badge tone="warning">{result.approval_status || 'pending_human_approval'}</Badge>
            </p>
            <p className="mt-2 text-xs text-accent">
              SYNAPSE does not execute production changes. Record a human decision below.
            </p>
            <div className="mt-4">
              <Label htmlFor="approval-note">Note (optional)</Label>
              <Textarea
                id="approval-note"
                rows={2}
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button disabled={!assessmentId || approvalBusy} onClick={() => void approve('approved')}>
                Approve (with conditions)
              </Button>
              <Button
                variant="danger"
                disabled={!assessmentId || approvalBusy}
                onClick={() => void approve('rejected')}
              >
                Reject
              </Button>
              <Button
                variant="accent"
                disabled={!assessmentId || approvalBusy}
                onClick={() => void approve('needs_more_evidence')}
              >
                Needs more evidence
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-surface p-5">
            <h3 className="font-display text-xl font-semibold">Retain outcome learning</h3>
            <p className="mt-1 text-sm text-text-muted">
              Capture the retry-handler leak learning so future preflights can recall it.
            </p>
            <form onSubmit={submitOutcome} className="mt-4 space-y-3">
              <div>
                <Label htmlFor="out-title">Outcome title</Label>
                <Input
                  id="out-title"
                  required
                  value={outcomeForm.title}
                  onChange={(e) => setOutcomeForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="out-body">Outcome</Label>
                <Textarea
                  id="out-body"
                  required
                  value={outcomeForm.outcome}
                  onChange={(e) => setOutcomeForm((f) => ({ ...f, outcome: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="out-notes">Correction notes</Label>
                <Textarea
                  id="out-notes"
                  value={outcomeForm.correction_notes}
                  onChange={(e) =>
                    setOutcomeForm((f) => ({ ...f, correction_notes: e.target.value }))
                  }
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-text-muted">
                <input
                  type="checkbox"
                  checked={outcomeForm.was_recommendation_useful}
                  onChange={(e) =>
                    setOutcomeForm((f) => ({
                      ...f,
                      was_recommendation_useful: e.target.checked,
                    }))
                  }
                />
                Recommendation was useful
              </label>
              <label className="flex items-center gap-2 text-sm text-text-muted">
                <input
                  type="checkbox"
                  checked={outcomeForm.retain_to_hindsight}
                  onChange={(e) =>
                    setOutcomeForm((f) => ({ ...f, retain_to_hindsight: e.target.checked }))
                  }
                />
                Retain to Hindsight when configured
              </label>
              <Button type="submit" disabled={outcomeBusy}>
                {outcomeBusy ? <Spinner /> : null}
                Submit outcome
              </Button>
              {outcomeMsg ? <p className="text-sm text-primary">{outcomeMsg}</p> : null}
            </form>
          </section>
        </div>
      ) : null}

      {history.length > 0 ? (
        <section className="mt-10">
          <h3 className="mb-3 font-display text-lg font-semibold">Recent assessments</h3>
          <ul className="space-y-2">
            {history.slice(0, 8).map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-sm"
              >
                <span>
                  {a.title}{' '}
                  <span className="text-text-muted">· {a.service}</span>
                </span>
                <div className="flex gap-2">
                  <Badge tone="muted">{a.risk_level || 'unknown'}</Badge>
                  <Badge tone="warning">{a.approval_status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
