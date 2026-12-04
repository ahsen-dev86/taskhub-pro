import { Loader2Icon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/auth-context'
import { Button } from '@/components/ui/button'
import { BulkActionsBar } from '@/features/tasks/BulkActionsBar'
import { DeleteTaskDialog } from '@/features/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import type { Task } from '@/lib/api/types'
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

  // Dialog state keeps the task while closing, so the text doesn't change
  // during the close animation. No task in the form = create.
  const [form, setForm] = useState<{ open: boolean; task?: Task }>({ open: false })
  const [deleting, setDeleting] = useState<{ open: boolean; task?: Task }>({ open: false })

  // Selection belongs to the page being viewed: any filter or page change
  // (a new URL) clears it, so a bulk action never hits rows you can't see.
  const viewKey = JSON.stringify(apiParams)
  const [selection, setSelection] = useState({ viewKey, ids: new Set<string>() })
  if (selection.viewKey !== viewKey) setSelection({ viewKey, ids: new Set() })
  // Only count rows still on screen (one may have moved after a refetch).
  const selectedIds = (page?.items ?? []).filter((t) => selection.ids.has(t.id)).map((t) => t.id)

  const setSelected = (ids: Set<string>) => setSelection({ viewKey, ids })
  const toggleOne = (id: string, checked: boolean) => {
    const ids = new Set(selection.ids)
    if (checked) ids.add(id)
    else ids.delete(id)
    setSelected(ids)
  }
  const toggleAll = (checked: boolean) =>
    setSelected(new Set(checked ? (page?.items ?? []).map((t) => t.id) : []))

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
        <div className="flex flex-wrap items-center gap-2">
          <ScopeTabs scopes={scopes} value={activeScope} onChange={(scope) => update({ scope })} />
          <Button onClick={() => setForm({ open: true })}>
            <PlusIcon aria-hidden />
            New task
          </Button>
        </div>
      </div>

      <TaskFiltersBar
        filters={filters}
        update={update}
        clearFilters={clearFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {selectedIds.length > 0 && (
        <BulkActionsBar ids={selectedIds} onDone={() => setSelected(new Set())} />
      )}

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
            selected={selection.ids}
            onSelect={toggleOne}
            onSelectAll={toggleAll}
            onEdit={(task) => setForm({ open: true, task })}
            onDelete={(task) => setDeleting({ open: true, task })}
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

      <TaskFormDialog
        open={form.open}
        task={form.task}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
      />
      <DeleteTaskDialog
        open={deleting.open}
        task={deleting.task}
        onOpenChange={(open) => setDeleting((d) => ({ ...d, open }))}
      />
    </div>
  )
}
