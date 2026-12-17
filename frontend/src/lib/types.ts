export type User = {
  id: string
  email: string
  full_name: string
  role: string
  team: string
  organization_id: string
  organization_name: string
}

export type TokenResponse = {
  access_token: string
  token_type: string
}

export type Memory = {
  id: string
  title: string
  content: string
  memory_type: string
  service: string | null
  team: string | null
  root_cause: string | null
  severity: string | null
  verification_status: string
  source_ref: string | null
  retained_in_hindsight: boolean
  hindsight_document_id: string | null
  tags: string[]
  created_at: string
}

export type MemoryCreate = {
  title: string
  content: string
  memory_type: string
  service?: string
  team?: string
  root_cause?: string
  severity?: string
  verification_status?: string
  source_ref?: string
  tags?: string[]
  retain_to_hindsight?: boolean
}

export type ClaimType = 'fact' | 'hypothesis' | 'insufficient_evidence' | string

export type RiskItem = {
  title: string
  severity: string
  rationale: string
  claim_type: ClaimType
  evidence_ids?: string[]
}

export type EvidenceItem = {
  evidence_id: string
  claim: string
  claim_type: ClaimType
  source_memory_id?: string | null
  quote?: string
}

export type Recommendation = {
  action: string
  priority: string
  requires_human_approval?: boolean
  evidence_ids?: string[]
}

export type ChecklistItem = {
  item: string
  why: string
  evidence_ids?: string[]
}

export type AnalysisResult = {
  summary?: string
  risk_level?: string
  risks?: RiskItem[]
  evidence?: EvidenceItem[]
  recommendations?: Recommendation[]
  testing_checklist?: ChecklistItem[]
  unsupported_or_insufficient?: string[]
  human_approval_required?: boolean
  execution_blocked?: boolean
  execution_note?: string
  memory_enabled?: boolean
  memory_used?: boolean
  latency_ms?: number
  retrieved_memories?: Array<Record<string, unknown>>
  hindsight_reflect?: string | null
  hindsight_error?: string | null
  assessment_id?: string
  approval_status?: string
  analysis_mode?: string
  groq_used?: boolean
}

export type Assessment = AnalysisResult & {
  id: string
  title: string
  proposal: string
  service: string
  created_at: string
}

export type OverviewAnalytics = {
  memory_count: number
  retained_in_hindsight: number
  assessments: number
  pending_approvals: number
  outcomes: number
  recommendation_usefulness_rate: number | null
  memories_by_type: Array<{ type: string; count: number }>
  memories_by_team: Array<{ team: string; count: number }>
  memories_by_service: Array<{ service: string; count: number }>
  risk_levels: Array<{ level: string; count: number }>
  memory_growth: Array<{ date: string; total: number; title: string }>
  recurring_failures: Array<{
    title: string
    service: string | null
    team: string | null
    root_cause: string | null
    severity: string | null
  }>
  recent_audit: Array<{
    action: string
    entity_type: string | null
    detail: string | null
    created_at: string
  }>
}

export type GraphData = {
  nodes: Array<{
    id: string
    data: { label: string; type: string }
    type: string
    position: { x: number; y: number }
  }>
  edges: Array<{
    id: string
    source: string
    target: string
    label?: string
    data?: { relation: string; weight: number }
  }>
}

export type HandoverResult = {
  role: string
  team: string
  focus_services: string[]
  narrative: string
  evidence: Array<{
    id: string
    title: string
    service: string | null
    type: string
    verification_status: string
    source_ref: string | null
    excerpt: string
  }>
  hindsight_reflect: string | null
  hindsight_error: string | null
  disclaimer: string
}

export type LearningLabResult = {
  proposal: { title: string; proposal: string; service: string }
  model?: {
    provider: string
    same_proposal: boolean
    same_model_config: boolean
    modes: string[]
  }
  none?: AnalysisResult
  local?: AnalysisResult
  hindsight?: AnalysisResult
  with_memory: AnalysisResult
  without_memory: AnalysisResult
  delta: {
    risks_none?: number
    risks_local?: number
    risks_hindsight?: number
    evidence_none?: number
    evidence_local?: number
    evidence_hindsight?: number
    memories_none?: number
    memories_local?: number
    memories_hindsight?: number
    latency_ms_none?: number
    latency_ms_local?: number
    latency_ms_hindsight?: number
    risks_with: number
    risks_without: number
    evidence_with: number
    evidence_without: number
    latency_ms_with?: number
    latency_ms_without?: number
  }
  note: string
}

export type IntegrationStatus = {
  hindsight: {
    configured?: boolean
    connected?: boolean
    mode?: string
    base_url?: string
    bank_id?: string
    api_version?: string | null
    message?: string
    last_error?: string | null
  }
  groq: {
    configured?: boolean
    model?: string
    base_url?: string
    message?: string
  }
  bank_id?: string
  env?: string
  notes?: Record<string, string>
}

export type HealthStatus = {
  status: string
  service: string
  hindsight_connected: boolean
  groq_configured: boolean
}

export type OutcomeResponse = {
  outcome_id: string
  memory_id: string
  retained_in_hindsight: boolean
  hindsight_error: string | null
  message: string
}

export type MissionEvent = {
  id: string
  sequence: number
  event_type: string
  tool_name?: string | null
  detail: string
  payload?: Record<string, unknown>
  success: boolean
  created_at: string
}

export type AgentMission = {
  id: string
  title: string
  mission: string
  mission_type: string
  service?: string | null
  status: string
  agent_status: string
  memory_enabled: boolean
  trigger_source: string
  assessment_id?: string | null
  risk_level: string
  summary: string
  recommendations: Recommendation[]
  evidence: EvidenceItem[]
  risks: RiskItem[]
  tools_selected: string[]
  retrieved_memories: Array<Record<string, unknown>>
  approval_status: string
  learning_outcome?: Record<string, unknown> | null
  error_message?: string | null
  latency_ms?: number | null
  tool_call_count: number
  round_count: number
  human_approval_required: boolean
  execution_blocked: boolean
  created_at: string
  updated_at?: string
  completed_at?: string | null
  events?: MissionEvent[]
}

export type AgentNotification = {
  id: string
  mission_id?: string | null
  title: string
  body: string
  severity: string
  read: boolean
  created_at: string
}

export type SimulatorResult = {
  label: string
  status: string
  scenario?: string
  delivery_id: string
  mission_id: string
  mission_status?: string
  risk_level?: string
  tools_selected?: string[]
  approval_status?: string
  human_approval_required?: boolean
  execution_blocked?: boolean
  note?: string
}
