import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

export function PageHeader({
  title,
  description,
  actions,
  action,
}: {
  title: string
  description?: string
  actions?: ReactNode
  action?: ReactNode
}) {
  const reduce = useReducedMotion()
  const trailing = actions ?? action
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mb-8 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="max-w-2xl">
        <h1 className="font-heading text-[28px] leading-tight tracking-tight text-espresso md:text-[32px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-[14px] leading-relaxed text-muted md:text-[15px]">{description}</p>
        ) : null}
      </div>
      {trailing ? <div className="flex flex-wrap items-center gap-2">{trailing}</div> : null}
    </motion.div>
  )
}
