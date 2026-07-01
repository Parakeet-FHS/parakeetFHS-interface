import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../../services/client'
import { AuthContext, type AuthContextValue } from './AuthContext'
import type { LoginInfo } from '../../services/contracts'

let initialRefreshPromise: Promise<LoginInfo | null> | null = null

function refreshInitialSession() {
  initialRefreshPromise ??= apiClient.auth
    .refresh()
    .then(token => (token.success ? token.data : null))
    .catch(() => null)

  return initialRefreshPromise
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<LoginInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      const restoredSession = await refreshInitialSession()

      if (!cancelled) {
        setSession(restoredSession)
        setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      login: async (email, pass) => {
        const token = await apiClient.auth.login(email, pass)
        if (!token.success) {
          throw new Error(token.error.message)
        }
        setSession(token.data)
      },
      logout: async () => {
        await apiClient.auth.logout()
        setSession(null)
      },
      refreshSession: async () => {
        const token = await apiClient.auth.refresh()
        setSession(token.success ? token.data : null)
      },
    }),
    [loading, session]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
