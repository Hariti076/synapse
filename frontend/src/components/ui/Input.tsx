import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '../../lib/cn'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-lg border border-border bg-bg px-3 py-2 text-text placeholder:text-text-muted/60',
        'focus:border-primary/50 focus:outline-none',
        className,
      )}
      {...props}
    />
  )
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-border bg-bg px-3 py-2 text-text placeholder:text-text-muted/60',
        'focus:border-primary/50 focus:outline-none resize-y min-h-[100px]',
        className,
      )}
      {...props}
    />
  )
}

export function Label({
  className,
  children,
  htmlFor,
}: {
  className?: string
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('mb-1.5 block text-sm text-text-muted', className)}
    >
      {children}
    </label>
  )
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-border bg-bg px-3 py-2 text-text',
        'focus:border-primary/50 focus:outline-none',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}
