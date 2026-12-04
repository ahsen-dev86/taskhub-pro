import { InboxIcon, LockIcon, RotateCwIcon, SearchXIcon, TriangleAlertIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { getErrorMessage, getStatus } from '@/lib/api/errors'

function StateBox({
  icon,
  title,
  children,
  action,
  role,
}: {
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
  role?: 'alert' | 'status'
}) {
  return (
    <div
      role={role}
      className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-14 text-center"
    >
      <div className="text-muted-foreground [&_svg]:size-8">{icon}</div>
      <h2 className="font-medium">{title}</h2>
      {children && <p className="max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function EmptyState({
  filtered,
  onClearFilters,
}: {
  filtered: boolean
  onClearFilters: () => void
}) {
  return filtered ? (
    <StateBox
      role="status"
      icon={<SearchXIcon aria-hidden />}
      title="No tasks match these filters"
      action={<Button variant="outline" onClick={onClearFilters}>Clear filters</Button>}
    >
      Search matches whole words in titles. Try fewer filters or a different word.
    </StateBox>
  ) : (
    <StateBox role="status" icon={<InboxIcon aria-hidden />} title="No tasks here yet">
      Tasks you create will show up in this list.
    </StateBox>
  )
}

/** 403 gets its own message: it means "wrong view for your role", not "broken". */
export function ErrorState({
  error,
  onRetry,
  onShowMine,
  onReset,
}: {
  error: unknown
  onRetry: () => void
  onShowMine: () => void
  onReset: () => void
}) {
  const status = getStatus(error)

  if (status === 403) {
    return (
      <StateBox
        role="alert"
        icon={<LockIcon aria-hidden />}
        title="You don't have access to this view"
        action={<Button onClick={onShowMine}>Show my tasks</Button>}
      >
        {getErrorMessage(error)}
      </StateBox>
    )
  }

  if (status === 400) {
    return (
      <StateBox
        role="alert"
        icon={<TriangleAlertIcon aria-hidden />}
        title="This link has invalid filters"
        action={<Button variant="outline" onClick={onReset}>Reset filters</Button>}
      >
        {getErrorMessage(error)}
      </StateBox>
    )
  }

  return (
    <StateBox
      role="alert"
      icon={<TriangleAlertIcon aria-hidden />}
      title="Couldn't load tasks"
      action={
        <Button variant="outline" onClick={onRetry}>
          <RotateCwIcon aria-hidden />
          Try again
        </Button>
      }
    >
      {getErrorMessage(error)}
    </StateBox>
  )
}
