import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageSpinner } from '@/components/FullPageSpinner'
import { useAuth } from './auth-context'

/** Protected routes: wait for the session check, then render or redirect. */
export function RequireAuth() {
  const auth = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') return <FullPageSpinner label="Restoring your session" />

  if (auth.status === 'anonymous') {
    // Remember where they were going (including filters in the URL), so an
    // expired session lands back on the same view. Not after a deliberate
    // Sign out: the next person to log in may be someone else.
    if (auth.signedOut) return <Navigate to="/login" replace />
    const from = location.pathname + location.search
    return <Navigate to="/login" replace state={{ from }} />
  }

  return <Outlet />
}
