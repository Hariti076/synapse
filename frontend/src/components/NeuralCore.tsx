import { useEffect, useId, useMemo, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '../lib/cn'
import { palette, type AgentVisualState } from '../lib/design-tokens'

type Props = {
  state?: AgentVisualState
  className?: string
  size?: number
  interactive?: boolean
  label?: string
  tone?: 'dark' | 'light'
}

const STATE_LABEL: Record<AgentVisualState, string> = {
  idle: 'Idle',
  investigating: 'Investigating',
  recalling: 'Recalling memory',
  analyzing: 'Analyzing evidence',
  awaiting_approval: 'Awaiting approval',
  learning: 'Verified learning',
  completed: 'Complete',
}

export function NeuralCore({
  state = 'idle',
  className,
  size = 220,
  interactive = true,
  label,
  tone = 'light',
}: Props) {
  const reduce = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointer = useRef({ x: 0.5, y: 0.5 })
  const gid = useId()

  const nodes = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        const r = 0.32 + (i % 3) * 0.06
        return { a, r, id: i }
      }),
    [],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    let t = 0

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = size
      const h = size
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const cx = w / 2 + (pointer.current.x - 0.5) * (interactive ? 8 : 0)
      const cy = h / 2 + (pointer.current.y - 0.5) * (interactive ? 8 : 0)
      const speed =
        state === 'investigating' || state === 'analyzing'
          ? 0.012
          : state === 'recalling' || state === 'learning'
            ? 0.008
            : 0.003
      if (!reduce) t += speed

      ctx.strokeStyle = 'rgba(167, 188, 189, 0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, w * 0.38, 0, Math.PI * 2)
      ctx.stroke()

      const pts = nodes.map((n) => {
        const spin = state === 'idle' || reduce ? 0 : t
        const breathe = state === 'idle' && !reduce ? Math.sin(t * 2) * 0.01 : 0
        const x = cx + Math.cos(n.a + spin) * w * (n.r + breathe)
        const y = cy + Math.sin(n.a + spin * 0.85) * h * (n.r + breathe)
        return { x, y, n }
      })

      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i]
          const b = pts[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const dist = Math.hypot(dx, dy)
          if (dist > w * 0.42) continue
          const lit =
            state === 'recalling' || state === 'learning' || state === 'analyzing' ? 0.55 : 0.22
          ctx.strokeStyle = `rgba(139, 177, 173, ${lit * (1 - dist / (w * 0.42))})`
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()

          if ((state === 'analyzing' || state === 'investigating') && !reduce) {
            const p = (Math.sin(t * 4 + i + j) + 1) / 2
            const px = a.x + (b.x - a.x) * p
            const py = a.y + (b.y - a.y) * p
            ctx.fillStyle = palette.veranda
            ctx.beginPath()
            ctx.arc(px, py, 1.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }

      for (const p of pts) {
        const active =
          state === 'recalling' ||
          state === 'learning' ||
          (state === 'awaiting_approval' && p.n.id % 3 === 0)
        ctx.fillStyle = active
          ? state === 'awaiting_approval'
            ? palette.cupid
            : palette.veranda
          : palette.sky
        ctx.beginPath()
        ctx.arc(p.x, p.y, active ? 3.2 : 2.1, 0, Math.PI * 2)
        ctx.fill()
      }

      const grd = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.15)
      if (state === 'awaiting_approval') {
        grd.addColorStop(0, 'rgba(230, 116, 142, 0.85)')
        grd.addColorStop(0.45, 'rgba(229, 169, 169, 0.35)')
      } else {
        grd.addColorStop(0, 'rgba(139, 177, 173, 0.9)')
        grd.addColorStop(0.45, 'rgba(167, 188, 189, 0.4)')
      }
      grd.addColorStop(1, 'rgba(139, 177, 173, 0)')
      ctx.fillStyle = grd
      ctx.beginPath()
      ctx.arc(cx, cy, w * 0.15, 0, Math.PI * 2)
      ctx.fill()

      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [state, size, interactive, nodes, reduce])

  return (
    <div
      className={cn('relative flex flex-col items-center gap-2', className)}
      onMouseMove={(e) => {
        if (!interactive) return
        const r = e.currentTarget.getBoundingClientRect()
        pointer.current = {
          x: (e.clientX - r.left) / r.width,
          y: (e.clientY - r.top) / r.height,
        }
      }}
    >
      <motion.div
        animate={
          reduce
            ? {}
            : state === 'idle'
              ? { scale: [1, 1.02, 1] }
              : state === 'completed'
                ? { scale: [1, 1.04, 1] }
                : { scale: 1 }
        }
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="relative"
        style={{ width: size, height: size }}
      >
        <div
          className="pointer-events-none absolute inset-8 rounded-full opacity-50 blur-2xl"
          style={{
            background:
              state === 'awaiting_approval'
                ? 'radial-gradient(circle, rgba(230,116,142,0.28), transparent 70%)'
                : 'radial-gradient(circle, rgba(139,177,173,0.28), transparent 70%)',
          }}
        />
        <canvas ref={canvasRef} aria-hidden className="relative z-10" />
        <svg className="pointer-events-none absolute inset-0" width={size} height={size}>
          <defs>
            <radialGradient id={`${gid}-halo`} cx="50%" cy="50%" r="50%">
              <stop offset="60%" stopColor="transparent" />
              <stop offset="100%" stopColor="rgba(167,188,189,0.3)" />
            </radialGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={size * 0.46} fill={`url(#${gid}-halo)`} />
        </svg>
      </motion.div>
      <p
        className={cn(
          'text-[11px] font-medium tracking-[0.14em] uppercase',
          tone === 'dark' ? 'text-sky' : 'text-muted',
        )}
      >
        {label || STATE_LABEL[state]}
      </p>
    </div>
  )
}
