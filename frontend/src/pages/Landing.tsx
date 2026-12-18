import { Link } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { NeuralBackground } from '../components/NeuralBackground'
import { NeuralCore } from '../components/NeuralCore'
import { Button } from '../components/ui/Button'
import { useAuth } from '../lib/auth'

const WORKFLOW = [
  'Mission',
  'Investigation',
  'Memory Retrieval',
  'Risk Analysis',
  'Human Approval',
  'Verified Learning',
] as const

export function Landing() {
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const heroRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const yCore = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 56])
  const opacityHero = useTransform(scrollYProgress, [0, 0.75], [1, 0.45])

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-lychee text-ink">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_-5%,rgba(139,177,173,0.28),transparent_50%),radial-gradient(ellipse_at_90%_10%,rgba(230,116,142,0.1),transparent_42%)]" />
      <NeuralBackground />

      <header className="relative z-20 mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <motion.p
          initial={reduce ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-heading text-[22px] font-bold tracking-tight text-ink"
        >
          SYNAPSE
        </motion.p>
        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/app">
              <Button>Open console</Button>
            </Link>
          ) : (
            <>
              <Link to="/signin">
                <Button variant="ghost">Sign in</Button>
              </Link>
              <Link to="/signup">
                <Button>Get started</Button>
              </Link>
            </>
          )}
        </div>
      </header>

      <motion.section
        ref={heroRef}
        style={{ opacity: opacityHero }}
        className="relative z-10 mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-12 md:grid-cols-[1.15fr_0.85fr] md:items-center md:gap-16 md:pt-20"
      >
        <div>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="font-heading text-[56px] font-bold leading-[1.05] tracking-tight text-ink md:text-[64px] lg:text-[72px]"
          >
            SYNAPSE
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.55 }}
            className="mt-6 max-w-xl font-heading text-[22px] font-semibold leading-snug text-ink md:text-[28px]"
          >
            Companies change. Employees leave. Intelligence stays.
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34 }}
            className="mt-4 text-[16px] text-muted md:text-[17px]"
          >
            Never make the same mistake twice.
          </motion.p>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.46 }}
            className="mt-5 max-w-lg text-[14px] leading-relaxed text-muted md:text-[15px]"
          >
            An autonomous, memory-powered organizational intelligence agent. It investigates with
            real Hindsight memory, grounds recommendations in evidence, and requires human approval
            before anything touches production.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.56 }}
            className="mt-10 flex flex-wrap gap-3"
          >
            <Link to={user ? '/app' : '/signin'}>
              <Button size="lg">
                Launch SYNAPSE
                <ArrowRight size={16} />
              </Button>
            </Link>
            <a href="#workflow">
              <Button size="lg" variant="secondary">
                See the workflow
              </Button>
            </a>
          </motion.div>
        </div>

        <motion.div style={{ y: yCore }} className="flex justify-center md:justify-end">
          <NeuralCore
            state="investigating"
            size={260}
            tone="light"
            label="Organizational intelligence core"
          />
        </motion.div>
      </motion.section>

      <section id="workflow" className="relative z-10 border-t border-border/80 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-heading text-[28px] font-semibold tracking-tight text-ink md:text-[32px]">
            From mission to verified learning
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] text-muted">
            Experiences become reusable intelligence — investigated by the agent, recalled from
            Hindsight, and retained only when verified.
          </p>
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW.map((step, i) => (
              <motion.div
                key={step}
                initial={reduce ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.05 }}
                className="panel p-5"
              >
                <p className="text-[11px] font-medium tracking-[0.16em] text-sky uppercase">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <p className="mt-3 font-heading text-[18px] font-semibold text-ink">{step}</p>
                <p className="mt-2 text-[13px] text-muted">
                  {i < WORKFLOW.length - 1 ? 'Flows into the next stage' : 'Feeds future missions'}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-heading text-[28px] font-semibold tracking-tight text-ink md:text-[32px]">
              Problem → Intelligence
            </h2>
            <motion.div
              initial={reduce ? false : { opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 space-y-4"
            >
              <div className="panel p-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-muted uppercase">
                  Without SYNAPSE
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  Tribal knowledge leaves with people. The same concurrency failure returns under a
                  new name.
                </p>
              </div>
              <div className="flex justify-center text-sky">↓</div>
              <div className="rounded-[14px] border border-veranda/35 bg-veranda/10 p-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-veranda uppercase">
                  With SYNAPSE
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-ink">
                  Verified outcomes are retained. The agent recalls them, flags risk, and blocks
                  silent production changes until a human decides.
                </p>
              </div>
            </motion.div>
          </div>
          <div className="flex justify-center">
            <NeuralCore
              state="learning"
              size={220}
              interactive={false}
              tone="light"
              label="Memory joining the network"
            />
          </div>
        </div>
      </section>

      <section className="relative z-10 border-t border-border/80 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <p className="font-heading text-[28px] font-semibold text-ink">Ready to investigate?</p>
            <p className="mt-2 text-[15px] text-muted">
              Launch the agent console and assign a mission.
            </p>
          </div>
          <Link to={user ? '/app' : '/signin'}>
            <Button size="lg">
              Launch SYNAPSE
              <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
