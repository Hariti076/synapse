import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'

const variants: Record<Variant, string> = {
  primary:
    'bg-burgundy text-white hover:bg-burgundy-deep shadow-sm shadow-burgundy/20 disabled:bg-taupe/50 disabled:text-white/80 disabled:shadow-none',
  secondary:
    'bg-white text-espresso border border-border hover:bg-champagne/60 hover:border-taupe',
  ghost: 'bg-transparent text-muted hover:text-espresso hover:bg-champagne/50',
  danger: 'bg-danger/10 text-danger border border-danger/25 hover:bg-danger/15',
  accent: 'bg-burgundy/10 text-burgundy border border-burgundy/20 hover:bg-burgundy/15',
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
        'inline-flex items-center justify-center gap-2 rounded-[8px] font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'h-8 px-3 text-sm',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-11 px-5 text-[15px]',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}
