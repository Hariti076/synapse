import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { DEMO_CREDENTIALS } from '../lib/constants'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
import { Spinner } from '../components/ui/Spinner'

export function SignIn() {
  const { user, login, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/app'

  const [email, setEmail] = useState<string>(DEMO_CREDENTIALS.email)
  const [password, setPassword] = useState<string>(DEMO_CREDENTIALS.password)
  const [orgSlug, setOrgSlug] = useState<string>(DEMO_CREDENTIALS.organization_slug)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!authLoading && user) return <Navigate to={from} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password, orgSlug)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Sign in failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 texture-ivory">
      <div className="w-full max-w-md panel p-8">
        <Link to="/" className="font-display text-[24px] font-semibold tracking-tight text-espresso">
          SYNAPSE
        </Link>
        <h1 className="mt-6 font-heading text-[28px] font-semibold tracking-tight text-espresso">
          Sign in
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          Demo: {DEMO_CREDENTIALS.email} / org slug{' '}
          <span className="font-medium text-espresso">{DEMO_CREDENTIALS.organization_slug}</span>
        </p>

        <form className="mt-8 space-y-4" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="org">Organization slug</Label>
            <Input
              id="org"
              required
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Spinner /> : null}
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-[14px] text-muted">
          No account?{' '}
          <Link to="/signup" className="font-medium text-burgundy hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}
