import { Badge, claimTone, riskTone } from './ui/Badge'
import type { AnalysisResult } from '../lib/types'

export function AssessmentPanel({
  result,
  title = 'Analysis',
}: {
  result: AnalysisResult
  title?: string
}) {
  return (
    <div className="space-y-6">
      <div className="panel p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h3 className="font-heading text-[18px] font-semibold tracking-tight text-espresso">{title}</h3>
          {result.risk_level ? (
            <Badge tone={riskTone(result.risk_level)}>
              Risk: {result.risk_level}
            </Badge>
          ) : null}
          {result.latency_ms != null ? (
            <Badge tone="muted">{result.latency_ms} ms</Badge>
          ) : null}
          {result.memory_enabled === false ? (
            <Badge tone="warning">Memory OFF</Badge>
          ) : result.memory_enabled ? (
            <Badge tone="success">Memory ON</Badge>
          ) : null}
          {result.groq_used === true ? (
            <Badge tone="primary">Groq LLM</Badge>
          ) : result.groq_used === false || result.analysis_mode === 'heuristic_evidence_linker' ? (
            <Badge tone="warning">Heuristic (Groq unavailable)</Badge>
          ) : null}
        </div>
        {result.summary ? (
          <p className="text-sm leading-relaxed text-muted">{result.summary}</p>
        ) : null}
        {result.analysis_mode ? (
          <p className="mt-2 text-xs text-muted">Analysis mode: {result.analysis_mode}</p>
        ) : null}
        {result.execution_note ? (
          <p className="mt-3 text-xs text-espresso">{result.execution_note}</p>
        ) : null}
        {result.hindsight_error ? (
          <p className="mt-2 text-xs text-danger">Hindsight: {result.hindsight_error}</p>
        ) : null}
      </div>

      {result.risks && result.risks.length > 0 ? (
        <section>
          <h4 className="mb-3 font-heading text-[16px] font-semibold tracking-tight text-espresso">Risks</h4>
          <div className="grid gap-3 md:grid-cols-2">
            {result.risks.map((risk, i) => (
              <div key={`${risk.title}-${i}`} className="panel p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <p className="font-medium">{risk.title}</p>
                  <Badge tone={riskTone(risk.severity)}>{risk.severity}</Badge>
                  <Badge tone={claimTone(risk.claim_type)}>{risk.claim_type}</Badge>
                </div>
                <p className="text-sm text-muted">{risk.rationale}</p>
                {risk.evidence_ids?.length ? (
                  <p className="mt-2 text-xs text-muted">
                    Evidence: {risk.evidence_ids.join(', ')}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {result.evidence && result.evidence.length > 0 ? (
        <section>
          <h4 className="mb-3 font-heading text-[16px] font-semibold tracking-tight text-espresso">Evidence</h4>
          <div className="grid gap-3">
            {result.evidence.map((ev) => (
              <div
                key={ev.evidence_id}
                className="panel p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone="primary">{ev.evidence_id}</Badge>
                  <Badge tone={claimTone(ev.claim_type)}>{ev.claim_type}</Badge>
                  {ev.source_memory_id ? (
                    <span className="text-xs text-muted">
                      source: {ev.source_memory_id}
                    </span>
                  ) : null}
                </div>
                  <p className="text-sm text-espresso leading-relaxed">{ev.claim}</p>
                {ev.quote && ev.quote !== ev.claim ? (
                  <blockquote className="mt-2 border-l-2 border-accent/40 pl-3 text-xs italic text-muted">
                    {ev.quote}
                  </blockquote>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {result.recommendations && result.recommendations.length > 0 ? (
        <section>
          <h4 className="mb-3 font-heading text-[16px] font-semibold tracking-tight text-espresso">
            Recommendations
          </h4>
          <ul className="space-y-2">
            {result.recommendations.map((rec, i) => (
              <li
                key={`${rec.action}-${i}`}
                className="rounded-lg border border-border bg-surface px-4 py-3 text-sm"
              >
                <div className="mb-1 flex flex-wrap gap-2">
                  <Badge tone={rec.priority === 'must' ? 'danger' : 'accent'}>
                    {rec.priority}
                  </Badge>
                  {rec.requires_human_approval ? (
                    <Badge tone="warning">human approval</Badge>
                  ) : null}
                </div>
                {rec.action}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.testing_checklist && result.testing_checklist.length > 0 ? (
        <section>
          <h4 className="mb-3 font-heading text-[16px] font-semibold tracking-tight text-espresso">
            Testing checklist
          </h4>
          <ul className="space-y-2">
            {result.testing_checklist.map((item, i) => (
              <li
                key={`${item.item}-${i}`}
                className="rounded-lg border border-border bg-surface px-4 py-3"
              >
                <p className="text-sm font-medium">{item.item}</p>
                <p className="mt-1 text-xs text-muted">{item.why}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.unsupported_or_insufficient && result.unsupported_or_insufficient.length > 0 ? (
        <section>
          <h4 className="mb-3 font-heading text-[16px] font-semibold tracking-tight text-espresso">
            Insufficient / unsupported
          </h4>
          <ul className="list-inside list-disc space-y-1 text-sm text-muted">
            {result.unsupported_or_insufficient.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.hindsight_reflect ? (
        <section className="rounded-[10px] border border-burgundy/20 bg-burgundy/5 p-4">
          <h4 className="mb-2 font-heading text-[16px] font-semibold tracking-tight text-espresso">
            Hindsight reflect
          </h4>
          <p className="whitespace-pre-wrap text-sm text-muted">{result.hindsight_reflect}</p>
        </section>
      ) : null}
    </div>
  )
}
