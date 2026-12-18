import { useState, type FormEvent, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AssessmentPanel } from '../components/AssessmentPanel'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { Spinner } from '../components/ui/Spinner'
import { api, ApiError } from '../lib/api'
import { NEXORA_DEMO_PROPOSAL } from '../lib/constants'
import { chartColors, palette } from '../lib/design-tokens'
import type { LearningLabResult } from '../lib/types'

export function LearningLab() {
  const reduce = useReducedMotion()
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
      setResult(await api.learningLabCompare({ title, proposal, service }))
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Comparison failed')
    } finally {
      setLoading(false)
    }
  }

  const none = result?.none ?? result?.without_memory
  const local = result?.local
  const hindsight = result?.hindsight ?? result?.with_memory

  const chartData = result
    ? [
        {
          mode: 'None',
          memories: result.delta.memories_none ?? 0,
          evidence: result.delta.evidence_none ?? result.delta.evidence_without,
          risks: result.delta.risks_none ?? result.delta.risks_without,
        },
        {
          mode: 'Local',
          memories: result.delta.memories_local ?? 0,
          evidence: result.delta.evidence_local ?? 0,
          risks: result.delta.risks_local ?? 0,
        },
        {
          mode: 'Hindsight',
          memories: result.delta.memories_hindsight ?? 0,
          evidence: result.delta.evidence_hindsight ?? result.delta.evidence_with,
          risks: result.delta.risks_hindsight ?? result.delta.risks_with,
        },
      ]
    : []

  return (
    <div className="space-y-8">
      <PageHeader
        title="Learning Lab"
        description="Hackathon highlight: identical proposal and Groq configuration across no historical memory, local SQLite only, and Hindsight-powered memory. Counts come from live API responses — not decorative."
      />

      <form onSubmit={onSubmit} className="panel space-y-4 p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="lab-title">Title</Label>
            <Input id="lab-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="lab-service">Service</Label>
            <Input
              id="lab-service"
              value={service}
              onChange={(e) => setService(e.target.value)}
              required
            />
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
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="panel p-5">
            <h2 className="font-heading text-[20px] font-semibold text-espresso">Comparison metrics</h2>
            <p className="mt-1 text-sm text-muted">
              Higher memory counts do not imply higher accuracy unless evaluation supports it.
            </p>
            <div className="mt-6 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke={chartColors.grid} vertical={false} />
                  <XAxis dataKey="mode" stroke={palette.muted} tick={{ fill: palette.muted }} />
                  <YAxis stroke={palette.muted} tick={{ fill: palette.muted }} />
                  <Tooltip
                    contentStyle={{
                      background: chartColors.tooltipBg,
                      border: `1px solid ${chartColors.tooltipBorder}`,
                      borderRadius: 8,
                      color: palette.espresso,
                    }}
                  />
                  <Bar dataKey="memories" fill={palette.burgundy} name="Memories" radius={4} />
                  <Bar dataKey="evidence" fill={palette.taupe} name="Evidence" radius={4} />
                  <Bar dataKey="risks" fill={palette.champagne} name="Risks" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <ModeColumn
              title="No historical memory"
              badge="none"
              tone="warning"
              delay={0}
              panel={none ? <AssessmentPanel result={none} title="General practice only" /> : null}
            />
            <ModeColumn
              title="Local memory only"
              badge="SQLite"
              tone="muted"
              delay={0.08}
              panel={
                local ? (
                  <AssessmentPanel result={local} title="Local organizational provenance" />
                ) : (
                  <p className="text-sm text-muted">Local mode unavailable in this response.</p>
                )
              }
            />
            <ModeColumn
              title="Hindsight-powered"
              badge="RECALL / REFLECT"
              tone="success"
              delay={0.16}
              panel={
                hindsight ? (
                  <AssessmentPanel
                    result={hindsight}
                    title="Hindsight-powered organizational memory"
                  />
                ) : null
              }
            />
          </div>
          <p className="text-sm text-muted">{result.note}</p>
        </motion.div>
      ) : null}
    </div>
  )
}

function ModeColumn({
  title,
  badge,
  tone,
  delay,
  panel,
}: {
  title: string
  badge: string
  tone: string
  delay: number
  panel: ReactNode
}) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="space-y-3"
    >
      <div className="flex items-center gap-2">
        <h2 className="font-heading text-[18px] font-semibold text-espresso">{title}</h2>
        <Badge tone={tone}>{badge}</Badge>
      </div>
      {panel}
    </motion.section>
  )
}
