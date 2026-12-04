import { CheckSquareIcon, LogOutIcon } from 'lucide-react'
import { Outlet } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { highestRole } from '@/lib/roles'
import { ThemeToggle } from './ThemeToggle'

export function AppLayout() {
  const auth = useAuth()
  const user = auth.status === 'authenticated' ? auth.user : null

  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <CheckSquareIcon className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">TaskHub Pro</span>

          <div className="ml-auto flex items-center gap-2">
            {user && (
              <div className="hidden items-center gap-2 text-sm sm:flex">
                <span className="text-muted-foreground">{user.email}</span>
                <Badge variant="secondary">
                  <span className="capitalize">{highestRole(user)}</span> · {user.orgId}
                </Badge>
              </div>
            )}
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={() => void auth.logout()}>
              <LogOutIcon aria-hidden />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
