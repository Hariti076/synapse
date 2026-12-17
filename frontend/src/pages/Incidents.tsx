import { useState, type FormEvent } from 'react'
import { AssessmentPanel } from '../components/AssessmentPanel'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import type { AnalysisResult } from '../lib/types'

export function Incidents() {
  const [title, setTitle] = useState('Payment API elevated latency')
  const [description, setDescription] = useState(
    'Checkout latency spiked after a concurrency change. Suspect connection pool pressure and possible retry-path leaks.',
  )
  const [service, setService] = useState('Payment API')
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const analysis = await api.analyzeIncident({
        title,
        description,
        service,
        memory_enabled: memoryEnabled,
      })
      setResult(analysis)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Incident Intelligence"
        description="Analyze an active or historical incident against organizational memory. SYNAPSE cites evidence and never executes remediations."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-4 rounded-xl border border-border bg-surface p-5"
      >
        <div>
          <Label htmlFor="inc-title">Incident title</Label>
          <Input id="inc-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="inc-service">Service</Label>
          <Input
            id="inc-service"
            required
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="inc-desc">Description</Label>
          <Textarea
            id="inc-desc"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => setMemoryEnabled(e.target.checked)}
          />
          Use organizational memory (Hindsight + local provenance)
        </label>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={loading}>
          {loading ? <Spinner /> : null}
          {loading ? 'Analyzing…' : 'Analyze incident'}
        </Button>
      </form>

      {result ? <AssessmentPanel result={result} title="Incident analysis" /> : null}
    </div>
  )
}
