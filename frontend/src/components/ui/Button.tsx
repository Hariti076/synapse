import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'

const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-bg hover:bg-primary/90 disabled:bg-primary/40',
  secondary:
    'bg-surface-elevated text-text border border-border hover:border-primary/40',
  ghost: 'bg-transparent text-text-muted hover:text-text hover:bg-surface-elevated',
  danger: 'bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25',
  accent: 'bg-accent/20 text-accent border border-accent/40 hover:bg-accent/30',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'px-3 py-1.5 text-sm',
        size === 'md' && 'px-4 py-2 text-sm',
        size === 'lg' && 'px-5 py-2.5 text-base',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}
