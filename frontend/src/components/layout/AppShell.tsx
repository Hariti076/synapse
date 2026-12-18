import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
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
import { PageTransition } from './PageTransition'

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
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()

  const onLogout = () => {
    logout()
    navigate('/')
  }

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-3">
      {NAV_ITEMS.map((item, i) => (
        <motion.div
          key={item.to}
          initial={reduce ? false : { opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.02 }}
        >
          <NavLink
            to={item.to}
            end={'end' in item ? item.end : false}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              cn(
                'group relative flex h-10 items-center gap-3 rounded-[8px] px-3 text-[14px] font-medium transition-colors',
                isActive
                  ? 'bg-white/10 text-ivory'
                  : 'text-champagne/80 hover:bg-white/5 hover:text-ivory',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-ivory" />
                ) : null}
                <span className={cn(isActive ? 'text-ivory' : 'text-taupe group-hover:text-ivory')}>
                  {icons[item.to] ?? <BookOpen size={18} />}
                </span>
                {item.label}
              </>
            )}
          </NavLink>
        </motion.div>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden bg-burgundy lg:flex lg:flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <p className="font-heading text-[22px] font-bold tracking-tight text-ivory">SYNAPSE</p>
          <p className="mt-1 text-[12px] text-champagne/75">Organizational intelligence</p>
        </div>
        {nav}
        <div className="border-t border-white/10 p-4">
          <p className="truncate text-[13px] font-medium text-ivory">{user?.full_name}</p>
          <p className="truncate text-[12px] text-champagne/70">
            {user?.organization_name} · {user?.role}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 w-full justify-start text-champagne hover:bg-white/10 hover:text-ivory"
            onClick={onLogout}
          >
            <LogOut size={16} /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-burgundy px-4 lg:hidden">
          <p className="font-heading text-lg font-bold text-ivory">SYNAPSE</p>
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="rounded-[8px] p-2 text-ivory hover:bg-white/10"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>

        {open ? (
          <div className="border-b border-white/10 bg-burgundy lg:hidden">
            {nav}
            <div className="border-t border-white/10 p-4">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-champagne hover:bg-white/10 hover:text-ivory"
                onClick={onLogout}
              >
                <LogOut size={16} /> Sign out
              </Button>
            </div>
          </div>
        ) : null}

        <main className="relative flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="relative mx-auto w-full max-w-[1120px]">
            <AnimatePresence mode="wait">
              <PageTransition key={location.pathname}>
                <Outlet />
              </PageTransition>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  )
}
