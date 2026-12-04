import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import * as authApi from '@/lib/api/auth'
import { refreshAccessToken, setSessionExpiredHandler } from '@/lib/api/client'
import { tokenStore } from '@/lib/api/token-store'
import { AuthContext, type AuthState } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  const signOutLocally = useCallback((signedOut = false) => {
    setState({ status: 'anonymous', user: null, signedOut })
    queryClient.clear() // don't leave the previous user's tasks in the cache
  }, [queryClient])

  // The refresh token couldn't be used (expired, revoked, reused).
  useEffect(() => {
    setSessionExpiredHandler(() => {
      signOutLocally()
      toast.error('Your session expired. Sign in again.')
    })
  }, [signOutLocally])

  // On load: the access token lives in memory, so it's gone after a reload.
  // If a refresh token is stored, trade it for a new access token silently.
  useEffect(() => {
    let cancelled = false
    async function restore() {
      if (!tokenStore.getRefresh()) {
        setState({ status: 'anonymous', user: null })
        return
      }
      try {
        await refreshAccessToken()
        const user = await authApi.fetchMe()
        if (!cancelled) setState({ status: 'authenticated', user })
      } catch {
        tokenStore.clear()
        if (!cancelled) setState({ status: 'anonymous', user: null })
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const user = await authApi.login(email, password)
    setState({ status: 'authenticated', user })
  }, [])

  const logout = useCallback(async () => {
    await authApi.logout()
    signOutLocally(true)
  }, [signOutLocally])

  const value = useMemo(() => ({ ...state, login, logout }), [state, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
