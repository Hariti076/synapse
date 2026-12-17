import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
  Activity,
  BookOpen,
  Brain,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { NAV_ITEMS } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

const icons: Record<string, ReactNode> = {
  '/app': <Brain size={18} />,
  '/app/overview': <LayoutDashboard size={18} />,
  '/app/memories': <BookOpen size={18} />,
  '/app/incidents': <ShieldAlert size={18} />,
  '/app/preflight': <Activity size={18} />,
  '/app/graph': <GitBranch size={18} />,
  '/app/handover': <Users size={18} />,
  '/app/learning-lab': <FlaskConical size={18} />,
  '/app/settings': <Settings size={18} />,
}

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()

  const onLogout = () => {
    logout()
    navigate('/')
  }

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {NAV_ITEMS.map((item, i) => (
        <motion.div
          key={item.to}
          initial={reduce ? false : { opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.03 }}
        >
          <NavLink
            to={item.to}
            end={'end' in item ? item.end : false}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition-colors',
                isActive
                  ? 'bg-heather/10 text-heather'
                  : 'text-decanting hover:bg-funkie/50 hover:text-heather',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-decanting" />
                ) : null}
                {icons[item.to] ?? <BookOpen size={18} />}
                {item.label}
              </>
            )}
          </NavLink>
        </motion.div>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-border bg-[linear-gradient(180deg,#1a1624_0%,#16131f_100%)] lg:flex lg:flex-col">
        <div className="border-b border-border px-5 py-6">
          <p className="font-display text-3xl tracking-tight text-heather">SYNAPSE</p>
          <p className="mt-1 text-xs text-decanting">Organizational intelligence agent</p>
        </div>
        {nav}
        <div className="border-t border-border p-4">
          <p className="truncate text-sm font-medium text-heather">{user?.full_name}</p>
          <p className="truncate text-xs text-decanting">
            {user?.organization_name} · {user?.role}
          </p>
          <Button variant="ghost" size="sm" className="mt-3 w-full justify-start" onClick={onLogout}>
            <LogOut size={16} /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-bg/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <p className="font-display text-xl text-heather">SYNAPSE</p>
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="rounded-[10px] p-2 text-heather hover:bg-funkie/50"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>

        {open ? (
          <div className="border-b border-border bg-surface lg:hidden">
            {nav}
            <div className="border-t border-border p-4">
              <Button variant="ghost" size="sm" className="w-full justify-start" onClick={onLogout}>
                <LogOut size={16} /> Sign out
              </Button>
            </div>
          </div>
        ) : null}

        <main className="relative flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(193,160,172,0.08),transparent_50%)]" />
          <div className="relative mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
