/** SYNAPSE pastel design system — warm light workspace. */
export const palette = {
  veranda: '#8BB1AD',
  sky: '#A7BCBD',
  lychee: '#EDECDB',
  melon: '#E5A9A9',
  cupid: '#E6748E',
  white: '#FFFFFF',
  /** Primary text — dark teal for accessible contrast on lychee */
  ink: '#243836',
  muted: '#5A6E6C',
  border: '#C9D6D4',
  danger: '#D45B6A',
  warning: '#C9922E',
  success: '#4A9B7A',
} as const

export const chartColors = {
  primary: palette.veranda,
  secondary: palette.sky,
  highlight: palette.cupid,
  soft: palette.melon,
  ink: palette.ink,
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  grid: '#D5E0DE',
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
