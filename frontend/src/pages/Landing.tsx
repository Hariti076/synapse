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
  const yCore = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 80])
  const opacityHero = useTransform(scrollYProgress, [0, 0.7], [1, 0.35])

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-bg text-heather">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(193,160,172,0.16),transparent_45%),radial-gradient(ellipse_at_80%_20%,rgba(74,63,75,0.5),transparent_40%)]" />
      <NeuralBackground />

      <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <motion.p
          initial={reduce ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-3xl tracking-tight"
        >
          SYNAPSE
        </motion.p>
        <div className="flex items-center gap-3">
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
        className="relative z-10 mx-auto grid max-w-6xl gap-10 px-6 pb-20 pt-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-16"
      >
        <div>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="font-display text-5xl leading-[1.05] tracking-tight md:text-6xl lg:text-7xl"
          >
            SYNAPSE
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.7 }}
            className="mt-6 max-w-xl font-display text-2xl leading-snug text-decanting md:text-3xl"
          >
            Companies change. Employees leave. Intelligence stays.
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.42 }}
            className="mt-4 text-lg text-heather/90"
          >
            Never make the same mistake twice.
          </motion.p>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55 }}
            className="mt-5 max-w-lg text-sm leading-relaxed text-decanting md:text-base"
          >
            An autonomous, memory-powered organizational intelligence agent. It investigates with
            real Hindsight memory, grounds recommendations in evidence, and requires human approval
            before anything touches production.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="mt-10 flex flex-wrap gap-3"
          >
            <Link to={user ? '/app' : '/signin'}>
              <Button size="lg">
                Launch SYNAPSE
                <ArrowRight size={18} />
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
          <NeuralCore state="investigating" size={280} label="Organizational intelligence core" />
        </motion.div>
      </motion.section>

      <section id="workflow" className="relative z-10 border-t border-border/50 bg-black/30 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-display text-3xl md:text-4xl">From mission to verified learning</h2>
          <p className="mt-3 max-w-2xl text-decanting">
            Experiences become reusable intelligence — investigated by the agent, recalled from
            Hindsight, and retained only when verified.
          </p>
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW.map((step, i) => (
              <motion.div
                key={step}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.06 }}
                className="panel-quiet p-5"
              >
                <p className="text-xs tracking-[0.2em] text-moonscape uppercase">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <p className="mt-3 font-display text-2xl text-heather">{step}</p>
                {i < WORKFLOW.length - 1 ? (
                  <p className="mt-2 text-xs text-decanting">Flows into the next stage</p>
                ) : (
                  <p className="mt-2 text-xs text-decanting">Feeds future missions</p>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-display text-3xl md:text-4xl">Problem → Intelligence</h2>
            <motion.div
              initial={reduce ? false : { opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 space-y-4"
            >
              <div className="panel p-4">
                <p className="text-xs uppercase tracking-wider text-moonscape">Without SYNAPSE</p>
                <p className="mt-2 text-decanting">
                  Tribal knowledge leaves with people. The same concurrency failure returns under a
                  new name.
                </p>
              </div>
              <div className="flex justify-center text-decanting">↓</div>
              <div className="panel border-decanting/40 p-4">
                <p className="text-xs uppercase tracking-wider text-heather">With SYNAPSE</p>
                <p className="mt-2 text-heather/90">
                  Verified outcomes are retained. The agent recalls them, flags risk, and blocks
                  silent production changes until a human decides.
                </p>
              </div>
            </motion.div>
          </div>
          <div className="flex justify-center">
            <NeuralCore state="learning" size={240} interactive={false} label="Memory joining the network" />
          </div>
        </div>
      </section>

      <section className="relative z-10 border-t border-border/50 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <p className="font-display text-3xl">Ready to investigate?</p>
            <p className="mt-2 text-decanting">Launch the agent console and assign a mission.</p>
          </div>
          <Link to={user ? '/app' : '/signin'}>
            <Button size="lg">
              Launch SYNAPSE
              <ArrowRight size={18} />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
