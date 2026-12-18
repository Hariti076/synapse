import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

const tones: Record<string, string> = {
  primary: 'bg-burgundy/10 text-burgundy border-burgundy/25',
  accent: 'bg-burgundy/10 text-burgundy border-burgundy/25',
  muted: 'bg-champagne/70 text-muted border-border',
  danger: 'bg-danger/10 text-danger border-danger/20',
  warning: 'bg-warning/10 text-warning border-warning/25',
  success: 'bg-success/10 text-success border-success/20',
  fact: 'bg-success/10 text-success border-success/20',
  hypothesis: 'bg-warning/10 text-warning border-warning/25',
  insufficient_evidence: 'bg-champagne text-muted border-border',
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
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-[0.04em] uppercase',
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
