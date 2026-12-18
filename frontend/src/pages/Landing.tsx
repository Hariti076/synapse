import { Link } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { NeuralBackground } from '../components/NeuralBackground'
import { NeuralCore } from '../components/NeuralCore'
import { Button } from '../components/ui/Button'
import { useAuth } from '../lib/auth'

const WORKFLOW = [
  {
    title: 'Mission',
    body: 'Assign an investigation in natural language. The agent plans its own path.',
  },
  {
    title: 'Investigation',
    body: 'Independent tool selection across incidents, solutions, and deployment history.',
  },
  {
    title: 'Memory Retrieval',
    body: 'Hindsight RECALL surfaces verified organizational experience — not generic docs.',
  },
  {
    title: 'Risk Analysis',
    body: 'Evidence-grounded risks and recommendations. Thin evidence stays labeled.',
  },
  {
    title: 'Human Approval',
    body: 'Nothing production-facing moves without an explicit human decision.',
  },
  {
    title: 'Verified Learning',
    body: 'Only verified outcomes are retained — improving the next investigation.',
  },
] as const

export function Landing() {
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const heroRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const yCore = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 48])
  const opacityHero = useTransform(scrollYProgress, [0, 0.8], [1, 0.4])

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-ivory text-espresso">
      <div className="texture-ivory pointer-events-none absolute inset-0" />
      <NeuralBackground />

      <header className="relative z-20 mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <motion.p
          initial={reduce ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="font-display text-[26px] font-semibold tracking-tight text-espresso"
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
        className="relative z-10 mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-14 md:grid-cols-[1.2fr_0.8fr] md:items-center md:gap-10 md:pt-20"
      >
        <div className="min-w-0">
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.7 }}
            className="font-display text-[42px] font-semibold leading-[1.05] tracking-tight text-espresso sm:text-[52px] md:text-[60px] lg:text-[68px]"
          >
            SYNAPSE
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.75 }}
            className="mt-7 max-w-xl font-display text-[26px] font-medium leading-[1.25] text-espresso md:text-[34px]"
          >
            Companies change. Employees leave. Intelligence stays.
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.36 }}
            className="mt-5 font-heading text-[17px] font-medium text-burgundy md:text-[18px]"
          >
            Never make the same mistake twice.
          </motion.p>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.48 }}
            className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted"
          >
            An autonomous, memory-powered organizational intelligence agent. It investigates with
            real Hindsight memory, grounds recommendations in evidence, and requires human approval
            before anything touches production.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.58 }}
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

        <motion.div
          style={{ y: yCore }}
          className="flex justify-center md:justify-end"
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        >
          <NeuralCore
            state="investigating"
            size={280}
            tone="light"
            label="Organizational intelligence core"
          />
        </motion.div>
      </motion.section>

      <section id="workflow" className="relative z-10 border-t border-border py-20">
        <div className="mx-auto max-w-6xl px-6">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
          >
            <p className="text-[12px] font-medium tracking-[0.16em] text-taupe uppercase">
              Agent workflow
            </p>
            <h2 className="mt-3 font-display text-[32px] font-semibold tracking-tight text-espresso md:text-[40px]">
              From mission to verified learning
            </h2>
            <p className="mt-3 max-w-2xl text-[15px] text-muted">
              Experiences become reusable intelligence — investigated by the agent, recalled from
              Hindsight, and retained only when verified.
            </p>
          </motion.div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW.map((step, i) => (
              <motion.div
                key={step.title}
                initial={reduce ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.05 }}
                whileHover={reduce ? undefined : { y: -2 }}
                className="panel group p-6 transition-shadow hover:shadow-md"
              >
                <p className="font-mono text-[11px] tracking-wider text-taupe">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <p className="mt-3 font-heading text-[18px] font-semibold text-espresso">
                  {step.title}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{step.body}</p>
                <div className="mt-4 h-px w-10 bg-burgundy/40 transition-all group-hover:w-16" />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-display text-[32px] font-semibold tracking-tight text-espresso md:text-[40px]">
              Problem → Intelligence
            </h2>
            <motion.div
              initial={reduce ? false : { opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 space-y-4"
            >
              <div className="panel p-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-taupe uppercase">
                  Without SYNAPSE
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  Tribal knowledge leaves with people. The same concurrency failure returns under a
                  new name.
                </p>
              </div>
              <div className="flex justify-center text-taupe">↓</div>
              <div className="rounded-[12px] border border-burgundy/25 bg-burgundy/[0.06] p-5">
                <p className="text-[11px] font-medium tracking-[0.12em] text-burgundy uppercase">
                  With SYNAPSE
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-espresso">
                  Verified outcomes are retained. The agent recalls them, flags risk, and blocks
                  silent production changes until a human decides.
                </p>
              </div>
            </motion.div>
          </div>
          <div className="flex justify-center">
            <NeuralCore
              state="learning"
              size={240}
              interactive={false}
              tone="light"
              label="Memory joining the network"
            />
          </div>
        </div>
      </section>

      <section className="relative z-10 border-t border-border py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <p className="font-display text-[28px] font-semibold text-espresso md:text-[32px]">
              Ready to investigate?
            </p>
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
