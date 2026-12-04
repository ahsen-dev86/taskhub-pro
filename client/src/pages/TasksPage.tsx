import { Loader2Icon } from 'lucide-react'
import { useAuth } from '@/auth/auth-context'
import { ScopeTabs } from '@/features/tasks/ScopeTabs'
import { TaskFiltersBar } from '@/features/tasks/TaskFiltersBar'
import { EmptyState, ErrorState } from '@/features/tasks/TaskListStates'
import { TaskPagination } from '@/features/tasks/TaskPagination'
import { TaskTable, TaskTableSkeleton } from '@/features/tasks/TaskTable'
import { SCOPE_LABEL } from '@/features/tasks/task-labels'
import { useTaskSearchParams } from '@/features/tasks/useTaskSearchParams'
import { useTasks } from '@/features/tasks/useTasks'
import { allowedScopes } from '@/lib/roles'

export function TasksPage() {
  const auth = useAuth()
  const user = auth.status === 'authenticated' ? auth.user : null
  const scopes = user ? allowedScopes(user) : ['mine' as const]

  const search = useTaskSearchParams()
  const { filters, apiParams, update, clearFilters, hasActiveFilters } = search
  const query = useTasks(apiParams)

  // The server picks the role's widest scope when none is in the URL.
  const activeScope = filters.scope ?? query.data?.scope ?? scopes[scopes.length - 1]
  const page = query.data
  const isRefreshing = query.isFetching && !query.isLoading

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold">{SCOPE_LABEL[activeScope]}</h1>
          {isRefreshing && (
            <Loader2Icon
              className="size-4 animate-spin text-muted-foreground"
              aria-label="Updating"
            />
          )}
        </div>
        <ScopeTabs scopes={scopes} value={activeScope} onChange={(scope) => update({ scope })} />
      </div>

      <TaskFiltersBar
        filters={filters}
        update={update}
        clearFilters={clearFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onShowMine={() => update({ scope: 'mine' })}
          onReset={() => update({ scope: undefined, status: [], priority: [], tags: [], q: '' })}
        />
      ) : !page ? (
        <TaskTableSkeleton />
      ) : page.items.length === 0 ? (
        <EmptyState filtered={hasActiveFilters} onClearFilters={clearFilters} />
      ) : (
        <div className={isRefreshing ? 'opacity-60 transition-opacity' : undefined}>
          <TaskTable
            tasks={page.items}
            caption={`${SCOPE_LABEL[activeScope]}, sorted by most recently updated`}
            showOwner={activeScope !== 'mine'}
          />
        </div>
      )}

      {page && page.items.length > 0 && !query.isError && (
        <TaskPagination
          count={page.items.length}
          limit={filters.limit}
          prevCursor={page.prevCursor}
          nextCursor={page.nextCursor}
          onPage={(cursor) => {
            update({ cursor })
            window.scrollTo({ top: 0 })
          }}
          onLimit={(limit) => update({ limit })}
        />
      )}
    </div>
  )
}
