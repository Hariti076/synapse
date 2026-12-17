import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

const tones: Record<string, string> = {
  primary: 'bg-decanting/20 text-heather border-decanting/35',
  accent: 'bg-heather/10 text-heather border-heather/25',
  muted: 'bg-funkie/60 text-decanting border-border',
  danger: 'bg-danger/15 text-danger border-danger/30',
  warning: 'bg-warning/15 text-warning border-warning/30',
  success: 'bg-success/15 text-success border-success/30',
  fact: 'bg-success/15 text-success border-success/30',
  hypothesis: 'bg-warning/15 text-warning border-warning/30',
  insufficient_evidence: 'bg-moonscape/25 text-decanting border-border',
}

export function Badge({
  children,
  tone = 'muted',
  className,
}: {
  children: ReactNode
  tone?: keyof typeof tones | string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase',
        tones[tone] ?? tones.muted,
        className,
      )}
    >
      {children}
    </span>
  )
}

export function claimTone(claimType?: string) {
  if (claimType === 'fact') return 'fact'
  if (claimType === 'hypothesis') return 'hypothesis'
  return 'insufficient_evidence'
}

export function riskTone(level?: string) {
  const l = (level || '').toLowerCase()
  if (l === 'critical' || l === 'high') return 'danger'
  if (l === 'medium') return 'warning'
  if (l === 'low') return 'success'
  return 'muted'
}
