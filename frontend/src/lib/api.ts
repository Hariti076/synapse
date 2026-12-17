import { API_BASE_URL, TOKEN_KEY } from './constants'
import type {
  AgentMission,
  AgentNotification,
  AnalysisResult,
  Assessment,
  GraphData,
  HealthStatus,
  HandoverResult,
  IntegrationStatus,
  LearningLabResult,
  Memory,
  MemoryCreate,
  OutcomeResponse,
  OverviewAnalytics,
  SimulatorResult,
  TokenResponse,
  User,
} from './types'

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (auth) {
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    let detail = res.statusText || 'Request failed'
    try {
      const body = (await res.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
      else if (Array.isArray(body.detail)) {
        detail = body.detail
          .map((d) => (typeof d === 'object' && d && 'msg' in d ? String((d as { msg: string }).msg) : String(d)))
          .join(', ')
      }
    } catch {
      /* keep statusText */
    }
    throw new ApiError(res.status, detail)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const api = {
  login(body: { email: string; password: string; organization_slug?: string }) {
    return request<TokenResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }, false)
  },

  signup(body: {
    email: string
    password: string
    full_name: string
    organization_name: string
    team?: string
    role?: string
  }) {
    return request<TokenResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(body),
    }, false)
  },

  me() {
    return request<User>('/api/auth/me')
  },

  listMemories(params?: { q?: string; memory_type?: string; service?: string }) {
    const qs = new URLSearchParams()
    if (params?.q) qs.set('q', params.q)
    if (params?.memory_type) qs.set('memory_type', params.memory_type)
    if (params?.service) qs.set('service', params.service)
    const query = qs.toString()
    return request<Memory[]>(`/api/memories${query ? `?${query}` : ''}`)
  },

  createMemory(body: MemoryCreate) {
    return request<Memory>('/api/memories', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  analyzeIncident(body: {
    title: string
    description: string
    service: string
    memory_enabled?: boolean
  }) {
    return request<AnalysisResult>('/api/incidents/analyze', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  runPreflight(body: {
    title: string
    proposal: string
    service: string
    memory_enabled?: boolean
  }) {
    return request<AnalysisResult>('/api/preflight', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  listPreflights() {
    return request<Assessment[]>('/api/preflight')
  },

  approvePreflight(id: string, body: { status: string; note?: string }) {
    return request<{ id: string; approval_status: string; note: string }>(
      `/api/preflight/${id}/approval`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  submitOutcome(body: {
    assessment_id?: string
    title: string
    outcome: string
    was_recommendation_useful?: boolean
    correction_notes?: string
    verified?: boolean
    retain_to_hindsight?: boolean
    service?: string
    team?: string
  }) {
    return request<OutcomeResponse>('/api/outcomes', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  learningLabCompare(body: { title: string; proposal: string; service?: string }) {
    return request<LearningLabResult>('/api/learning-lab/compare', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  overview() {
    return request<OverviewAnalytics>('/api/analytics/overview')
  },

  graph() {
    return request<GraphData>('/api/graph')
  },

  handover(body: { role: string; team: string; focus_services?: string[] }) {
    return request<HandoverResult>('/api/handover', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  integrations() {
    return request<IntegrationStatus>('/api/settings/integrations')
  },

  health() {
    return request<HealthStatus>('/api/settings/health', {}, false)
  },

  listMissions(params?: { status?: string }) {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    const query = qs.toString()
    return request<AgentMission[]>(`/api/missions${query ? `?${query}` : ''}`)
  },

  getMission(id: string) {
    return request<AgentMission>(`/api/missions/${id}`)
  },

  createMission(body: {
    title: string
    mission: string
    service?: string
    mission_type?: string
    memory_enabled?: boolean
    run_immediately?: boolean
  }) {
    return request<AgentMission>('/api/missions', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  approveMission(id: string, body: { status: string; note?: string }) {
    return request<{ id: string; approval_status: string; note: string }>(
      `/api/missions/${id}/approval`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  missionLearn(
    id: string,
    body: {
      actual_outcome: string
      predicted_accurate: boolean
      what_was_learned: string
      retain_to_hindsight?: boolean
      verified?: boolean
    },
  ) {
    return request<{ mission_id: string; learning: Record<string, unknown>; message: string }>(
      `/api/missions/${id}/learn`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  listNotifications(unreadOnly = false) {
    const qs = unreadOnly ? '?unread_only=true' : ''
    return request<AgentNotification[]>(`/api/notifications${qs}`)
  },

  simulateEvent(body: {
    scenario: string
    service?: string
    title?: string
    details?: string
  }) {
    return request<SimulatorResult>('/api/webhooks/simulator', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
}
