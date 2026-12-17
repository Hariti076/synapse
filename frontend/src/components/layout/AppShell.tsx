import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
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

  const onLogout = () => {
    logout()
    navigate('/')
  }

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={'end' in item ? item.end : false}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
              isActive
                ? 'bg-primary/15 text-primary'
                : 'text-text-muted hover:bg-surface-elevated hover:text-text',
            )
          }
        >
          {icons[item.to] ?? <BookOpen size={18} />}
          {item.label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-border bg-surface lg:flex lg:flex-col">
        <div className="border-b border-border px-5 py-5">
          <p className="font-display text-2xl font-semibold tracking-tight text-primary">
            SYNAPSE
          </p>
          <p className="mt-1 text-xs text-text-muted">Never make the same mistake twice.</p>
        </div>
        {nav}
        <div className="border-t border-border p-4">
          <p className="truncate text-sm font-medium">{user?.full_name}</p>
          <p className="truncate text-xs text-text-muted">
            {user?.organization_name} · {user?.role}
          </p>
          <Button variant="ghost" size="sm" className="mt-3 w-full justify-start" onClick={onLogout}>
            <LogOut size={16} /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
          <p className="font-display text-xl font-semibold text-primary">SYNAPSE</p>
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="rounded-lg p-2 text-text hover:bg-surface"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>

        {open ? (
          <div className="border-b border-border bg-surface lg:hidden">
            {nav}
            <div className="border-t border-border p-4">
              <p className="text-sm">{user?.full_name}</p>
              <Button variant="ghost" size="sm" className="mt-2" onClick={onLogout}>
                <LogOut size={16} /> Sign out
              </Button>
            </div>
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
