/** Centralized design tokens — mandatory palette. */
export const palette = {
  backInBlack: '#16131F',
  mountainHeather: '#F0D9E4',
  decanting: '#C1A0AC',
  funkieFriday: '#4A3F4B',
  moonscape: '#806C79',
  danger: '#E08A8A',
  warning: '#D4B27A',
  success: '#8FBFA8',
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
