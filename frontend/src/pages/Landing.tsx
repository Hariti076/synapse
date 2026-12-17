import { Link } from 'react-router-dom'
import { ArrowRight, Brain, Shield, Sparkles } from 'lucide-react'
import { NeuralBackground } from '../components/NeuralBackground'
import { Button } from '../components/ui/Button'
import { useAuth } from '../lib/auth'

export function Landing() {
  const { user } = useAuth()

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(118,199,165,0.12),_transparent_55%)]" />
      <NeuralBackground />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <p className="font-display text-2xl font-semibold tracking-tight text-primary md:text-3xl">
          SYNAPSE
        </p>
        <div className="flex items-center gap-3">
          {user ? (
            <Link to="/app">
              <Button>Open app</Button>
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

      <main className="relative z-10 mx-auto flex max-w-6xl flex-col px-6 pb-24 pt-16 md:pt-24">
        <div className="animate-fade-up max-w-3xl">
          <p className="font-display text-5xl font-semibold leading-[1.05] tracking-tight text-text md:text-7xl">
            SYNAPSE
          </p>
          <h1 className="mt-6 max-w-2xl font-display text-2xl font-medium leading-snug text-accent md:text-3xl">
            Never make the same mistake twice.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-text-muted md:text-lg">
            Organizational memory that retains verified incidents, runs decision preflight against
            real evidence, and requires human approval before anything touches production.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to={user ? '/app' : '/signin'}>
              <Button size="lg">
                {user ? 'Continue to app' : 'Sign in to demo'}
                <ArrowRight size={18} />
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="lg" variant="secondary">
                Create organization
              </Button>
            </Link>
          </div>
        </div>

        <section className="mt-28 grid gap-10 border-t border-border pt-16 md:grid-cols-3">
          {[
            {
              icon: <Brain className="text-primary" size={22} />,
              title: 'Memory Vault',
              body: 'Provenance-backed incidents, outcomes, and failed attempts — labeled fact, hypothesis, or insufficient.',
            },
            {
              icon: <Shield className="text-accent" size={22} />,
              title: 'Decision Preflight',
              body: 'Surface recurrence risk before you ship. Checklist, evidence cards, and blocked execution until humans approve.',
            },
            {
              icon: <Sparkles className="text-primary" size={22} />,
              title: 'Learning Lab',
              body: 'Compare the same proposal with organizational memory on versus off — see what Hindsight actually changes.',
            },
          ].map((item, i) => (
            <div
              key={item.title}
              className="animate-fade-up"
              style={{ animationDelay: `${0.15 + i * 0.1}s` }}
            >
              <div className="mb-4">{item.icon}</div>
              <h2 className="font-display text-xl font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{item.body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}
