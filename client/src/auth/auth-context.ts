import { createContext, useContext } from 'react'
import type { User } from '@/lib/api/types'

export type AuthState =
  | { status: 'loading'; user: null }
  /** `signedOut`: the user clicked Sign out (vs. never signed in / session expired). */
  | { status: 'anonymous'; user: null; signedOut?: boolean }
  | { status: 'authenticated'; user: User }

export type AuthContextValue = AuthState & {
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
