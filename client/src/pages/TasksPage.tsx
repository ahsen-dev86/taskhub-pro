import { useAuth } from '@/auth/auth-context'

/** Placeholder until the tasks UI lands. */
export function TasksPage() {
  const auth = useAuth()
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">Tasks</h1>
      {auth.status === 'authenticated' && (
        <p className="text-muted-foreground">Signed in as {auth.user.email}.</p>
      )}
    </div>
  )
}
