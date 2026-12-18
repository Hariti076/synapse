/** SYNAPSE Warm Luxury design system — editorial enterprise intelligence. */
export const palette = {
  ivory: '#F8F5EF',
  champagne: '#E6DCCD',
  taupe: '#B7A18C',
  burgundy: '#762E40',
  espresso: '#292421',
  white: '#FFFCF8',
  /** Darker burgundy for hover / accessible accents */
  burgundyDeep: '#5C2432',
  muted: '#6B5E52',
  border: '#DDD2C3',
  danger: '#9B3045',
  warning: '#A67C3D',
  success: '#4F6B4E',
} as const

export const chartColors = {
  primary: palette.burgundy,
  secondary: palette.taupe,
  soft: palette.champagne,
  ink: palette.espresso,
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  grid: '#DDD2C3',
  tooltipBg: palette.white,
  tooltipBorder: palette.border,
  tick: palette.muted,
} as const

export type AgentVisualState =
  | 'idle'
  | 'investigating'
  | 'recalling'
  | 'analyzing'
  | 'awaiting_approval'
  | 'learning'
  | 'completed'

export function agentStateFromMission(mission?: {
  status?: string
  agent_status?: string
  tools_selected?: string[]
  learning_outcome?: unknown
  events?: Array<{ event_type?: string; tool_name?: string | null }>
} | null): AgentVisualState {
  if (!mission) return 'idle'
  if (mission.learning_outcome) return 'learning'
  if (mission.status === 'awaiting_approval') return 'awaiting_approval'
  if (mission.status === 'completed' || mission.status === 'failed') return 'completed'

  const tools = mission.tools_selected || []
  const recent = [...(mission.events || [])].reverse().find((e) => e.event_type === 'tool_call')
  const tool = recent?.tool_name || tools[tools.length - 1]

  if (tool === 'hindsight_recall' || tool === 'hindsight_reflect') return 'recalling'
  if (
    tool === 'analyze_proposed_changes' ||
    tool === 'generate_preventive_checklist' ||
    tool === 'retrieve_solutions'
  ) {
    return 'analyzing'
  }
  if (
    mission.status === 'investigating' ||
    mission.status === 'queued' ||
    (mission.agent_status || '').startsWith('round') ||
    mission.agent_status === 'tool_execution' ||
    mission.agent_status === 'planning'
  ) {
    return 'investigating'
  }
  return 'idle'
}
