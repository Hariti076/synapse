import { useState, type FormEvent } from 'react'
import { AssessmentPanel } from '../components/AssessmentPanel'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import { NEXORA_DEMO_PROPOSAL } from '../lib/constants'
import type { LearningLabResult } from '../lib/types'

export function LearningLab() {
  const [title, setTitle] = useState<string>(NEXORA_DEMO_PROPOSAL.title)
  const [proposal, setProposal] = useState<string>(NEXORA_DEMO_PROPOSAL.proposal)
  const [service, setService] = useState<string>(NEXORA_DEMO_PROPOSAL.service)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<LearningLabResult | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const data = await api.learningLabCompare({ title, proposal, service })
      setResult(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Comparison failed')
    } finally {
      setLoading(false)
    }
  }

  const none = result?.none ?? result?.without_memory
  const local = result?.local
  const hindsight = result?.hindsight ?? result?.with_memory

  return (
    <div className="space-y-8">
      <PageHeader
        title="Learning Lab"
        description="Fair comparison: identical proposal and Groq model config across no historical memory, local SQLite memory only, and Hindsight-powered memory."
      />

      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="lab-title">Title</Label>
            <Input id="lab-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="lab-service">Service</Label>
            <Input id="lab-service" value={service} onChange={(e) => setService(e.target.value)} required />
          </div>
        </div>
        <div>
          <Label htmlFor="lab-proposal">Proposal</Label>
          <Textarea
            id="lab-proposal"
            rows={4}
            value={proposal}
            onChange={(e) => setProposal(e.target.value)}
            required
          />
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? <Spinner /> : null}
          Compare three memory modes
        </Button>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </form>

      {result ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Metric label="Evidence (none)" value={String(result.delta.evidence_none ?? result.delta.evidence_without)} />
            <Metric label="Evidence (local)" value={String(result.delta.evidence_local ?? '—')} />
            <Metric label="Evidence (hindsight)" value={String(result.delta.evidence_hindsight ?? result.delta.evidence_with)} />
            <Metric label="Memories (none)" value={String(result.delta.memories_none ?? 0)} />
            <Metric label="Memories (local)" value={String(result.delta.memories_local ?? 0)} />
            <Metric label="Memories (hindsight)" value={String(result.delta.memories_hindsight ?? 0)} />
          </div>
          <p className="text-sm text-text-muted">{result.note}</p>
          <div className="grid gap-6 xl:grid-cols-3">
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl">No historical memory</h2>
                <Badge tone="warning">none</Badge>
              </div>
              {none ? <AssessmentPanel result={none} title="General practice only" /> : null}
            </section>
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl">Local memory only</h2>
                <Badge tone="muted">SQLite</Badge>
              </div>
              {local ? (
                <AssessmentPanel result={local} title="Local organizational provenance" />
              ) : (
                <p className="text-sm text-text-muted">Local mode unavailable in this response.</p>
              )}
            </section>
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl">Hindsight memory</h2>
                <Badge tone="success">RECALL / REFLECT</Badge>
              </div>
              {hindsight ? (
                <AssessmentPanel result={hindsight} title="Hindsight-powered organizational memory" />
              ) : null}
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-xs uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl text-wine">{value}</p>
    </div>
  )
}
