import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Spinner } from '../components/ui/Spinner'

export function SignUp() {
  const { user, signup, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email: '',
    password: '',
    full_name: '',
    organization_name: '',
    team: 'Development',
    role: 'engineer',
  })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!authLoading && user) return <Navigate to="/app" replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await signup(form)
      navigate('/app', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Sign up failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-10 texture-ivory">
      <div className="w-full max-w-md panel p-8">
        <Link to="/" className="font-display text-[24px] font-semibold tracking-tight text-espresso">
          SYNAPSE
        </Link>
        <h1 className="mt-6 font-heading text-[28px] font-semibold tracking-tight text-espresso">
          Create account
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          Creates a new organization and admin-capable engineer account.
        </p>

        <form className="mt-8 space-y-4" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              required
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="password">Password (min 8)</Label>
            <Input
              id="password"
              type="password"
              minLength={8}
              required
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="org">Organization name</Label>
            <Input
              id="org"
              required
              value={form.organization_name}
              onChange={(e) => setForm((f) => ({ ...f, organization_name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="team">Team</Label>
              <Input
                id="team"
                value={form.team}
                onChange={(e) => setForm((f) => ({ ...f, team: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="role">Role</Label>
              <Select
                id="role"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="engineer">Engineer</option>
                <option value="sre">SRE</option>
                <option value="admin">Admin</option>
                <option value="qa">QA</option>
                <option value="viewer">Viewer</option>
              </Select>
            </div>
          </div>
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Spinner /> : null}
            {submitting ? 'Creating…' : 'Sign up'}
          </Button>
        </form>

        <p className="mt-6 text-center text-[14px] text-muted">
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-burgundy hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
