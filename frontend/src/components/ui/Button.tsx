import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'

const variants: Record<Variant, string> = {
  primary:
    'bg-decanting text-black hover:bg-heather disabled:bg-moonscape/40 disabled:text-heather/50',
  secondary:
    'bg-funkie/80 text-heather border border-border hover:border-decanting/70 hover:bg-funkie',
  ghost: 'bg-transparent text-decanting hover:text-heather hover:bg-funkie/40',
  danger: 'bg-danger/15 text-danger border border-danger/35 hover:bg-danger/25',
  accent: 'bg-heather/15 text-heather border border-heather/30 hover:bg-heather/25',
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
        'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'px-3 py-1.5 text-sm',
        size === 'md' && 'px-4 py-2.5 text-sm',
        size === 'lg' && 'px-5 py-3 text-base',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}
