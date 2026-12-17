import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, setToken } from './api'
import { TOKEN_KEY } from './constants'
import type { User } from './types'

type AuthContextValue = {
  user: User | null
  loading: boolean
  login: (email: string, password: string, organizationSlug: string) => Promise<void>
  signup: (payload: {
    email: string
    password: string
    full_name: string
    organization_name: string
    team?: string
    role?: string
  }) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await api.me()
      setUser(me)
    } catch {
      setToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = useCallback(
    async (email: string, password: string, organizationSlug: string) => {
      const { access_token } = await api.login({
        email,
        password,
        organization_slug: organizationSlug,
      })
      setToken(access_token)
      const me = await api.me()
      setUser(me)
    },
    [],
  )

  const signup = useCallback(
    async (payload: {
      email: string
      password: string
      full_name: string
      organization_name: string
      team?: string
      role?: string
    }) => {
      const { access_token } = await api.signup(payload)
      setToken(access_token)
      const me = await api.me()
      setUser(me)
    },
    [],
  )

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, signup, logout, refresh }),
    [user, loading, login, signup, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
