import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import type { Memory } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Badge, claimTone } from '../components/ui/Badge'
import { Input, Label, Select, Textarea } from '../components/ui/Input'
import { PageLoader, Spinner } from '../components/ui/Spinner'

export function Memories() {
  const [memories, setMemories] = useState<Memory[]>([])
  const [q, setQ] = useState('')
  const [memoryType, setMemoryType] = useState('')
  const [service, setService] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: '',
    content: '',
    memory_type: 'incident',
    service: '',
    team: '',
    root_cause: '',
    severity: 'medium',
    verification_status: 'verified',
    retain_to_hindsight: true,
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const rows = await api.listMemories({
        q: q || undefined,
        memory_type: memoryType || undefined,
        service: service || undefined,
      })
      setMemories(rows)
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load memories')
    } finally {
      setLoading(false)
    }
  }, [q, memoryType, service])

  useEffect(() => {
    void load()
  }, [load])

  const onCreate = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await api.createMemory({
        ...form,
        service: form.service || undefined,
        team: form.team || undefined,
        root_cause: form.root_cause || undefined,
      })
      setShowForm(false)
      setForm({
        title: '',
        content: '',
        memory_type: 'incident',
        service: '',
        team: '',
        root_cause: '',
        severity: 'medium',
        verification_status: 'verified',
        retain_to_hindsight: true,
      })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to create memory')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Memory Vault"
        description="Search and retain organizational experiences with verification status and Hindsight provenance."
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'Add memory'}
          </Button>
        }
      />

      <div className="mb-6 flex flex-col gap-3 md:flex-row">
        <Input
          placeholder="Search title or content…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search memories"
        />
        <Select
          value={memoryType}
          onChange={(e) => setMemoryType(e.target.value)}
          aria-label="Filter by type"
        >
          <option value="">All types</option>
          <option value="incident">Incident</option>
          <option value="failed_attempt">Failed attempt</option>
          <option value="solution">Solution</option>
          <option value="decision">Decision</option>
          <option value="feedback">Feedback</option>
          <option value="outcome">Outcome</option>
        </Select>
        <Input
          placeholder="Service filter"
          value={service}
          onChange={(e) => setService(e.target.value)}
          aria-label="Filter by service"
        />
      </div>

      {showForm ? (
        <form
          onSubmit={onCreate}
          className="mb-8 grid gap-3 rounded-xl border border-border bg-surface p-5 md:grid-cols-2"
        >
          <div className="md:col-span-2">
            <Label htmlFor="m-title">Title</Label>
            <Input
              id="m-title"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="m-content">Content</Label>
            <Textarea
              id="m-content"
              required
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="m-type">Type</Label>
            <Select
              id="m-type"
              value={form.memory_type}
              onChange={(e) => setForm((f) => ({ ...f, memory_type: e.target.value }))}
            >
              <option value="incident">Incident</option>
              <option value="failed_attempt">Failed attempt</option>
              <option value="outcome">Outcome</option>
              <option value="playbook">Playbook</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="m-status">Verification</Label>
            <Select
              id="m-status"
              value={form.verification_status}
              onChange={(e) => setForm((f) => ({ ...f, verification_status: e.target.value }))}
            >
              <option value="verified">Verified</option>
              <option value="hypothesis">Hypothesis</option>
              <option value="insufficient_evidence">Insufficient evidence</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="m-service">Service</Label>
            <Input
              id="m-service"
              value={form.service}
              onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="m-severity">Severity</Label>
            <Select
              id="m-severity"
              value={form.severity}
              onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm text-text-muted md:col-span-2">
            <input
              type="checkbox"
              checked={form.retain_to_hindsight}
              onChange={(e) => setForm((f) => ({ ...f, retain_to_hindsight: e.target.checked }))}
            />
            Retain to Hindsight when configured
          </label>
          <div className="md:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner /> : null}
              Save memory
            </Button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="mb-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <PageLoader label="Loading memories…" />
      ) : memories.length === 0 ? (
        <p className="text-text-muted">No memories match these filters.</p>
      ) : (
        <ul className="space-y-3">
          {memories.map((m) => (
            <li key={m.id} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">{m.title}</h2>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="primary">{m.memory_type}</Badge>
                  <Badge tone={claimTone(m.verification_status)}>{m.verification_status}</Badge>
                  {m.retained_in_hindsight ? (
                    <Badge tone="success">Hindsight</Badge>
                  ) : (
                    <Badge tone="muted">Local only</Badge>
                  )}
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{m.content}</p>
              <p className="mt-3 text-xs text-text-muted">
                {[m.service, m.team, m.severity, m.source_ref]
                  .filter(Boolean)
                  .join(' · ')}
                {m.created_at ? ` · ${new Date(m.created_at).toLocaleString()}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
