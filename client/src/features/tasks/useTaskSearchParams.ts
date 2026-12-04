import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { TaskListParams } from '@/lib/api/tasks'
import type { TaskPriority, TaskScope, TaskStatus } from '@/lib/api/types'
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PRIORITIES, SCOPES, STATUSES } from './task-labels'

/**
 * The URL is the single source of truth for what the table shows:
 *   /tasks?scope=org&status=todo,in_progress&tags=bug&q=login&cursor=...&limit=20
 * So filters survive a reload, can be shared as a link, and the browser's
 * back button walks back through pages and filter changes.
 */

const splitList = (value: string | null) =>
  (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

function pick<T extends string>(value: string | null, allowed: readonly T[]): T[] {
  return [...new Set(splitList(value))].filter((v): v is T =>
    (allowed as readonly string[]).includes(v),
  )
}

export interface TaskFilters {
  scope?: TaskScope
  status: TaskStatus[]
  priority: TaskPriority[]
  tags: string[]
  q: string
  cursor?: string
  limit: number
}

type Patch = Partial<Omit<TaskFilters, 'cursor'>> & { cursor?: string | null }

/** A patch, or a function computing one from the latest filters. */
export type FilterUpdate = Patch | ((current: TaskFilters) => Patch)

function parseFilters(searchParams: URLSearchParams): TaskFilters {
  const scope = searchParams.get('scope')
  const limit = Number(searchParams.get('limit'))
  return {
    // Unknown values in a hand-edited URL are dropped instead of sent.
    scope: (SCOPES as string[]).includes(scope ?? '') ? (scope as TaskScope) : undefined,
    status: pick(searchParams.get('status'), STATUSES),
    priority: pick(searchParams.get('priority'), PRIORITIES),
    tags: [...new Set(splitList(searchParams.get('tags')).map((t) => t.toLowerCase()))],
    q: searchParams.get('q')?.trim() ?? '',
    cursor: searchParams.get('cursor') || undefined,
    limit: (PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_PAGE_SIZE,
  }
}

export function useTaskSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  /**
   * Any filter change drops the cursor (back to page 1); only page
   * navigation sets one. `replace` avoids a history entry per keystroke.
   *
   * We start from window.location, not the rendered searchParams: React
   * Router re-renders in a transition, so two quick clicks would otherwise
   * both start from the same stale URL and the first change would be lost.
   */
  const update = useCallback(
    (change: FilterUpdate, { replace = false }: { replace?: boolean } = {}) => {
      const current = new URLSearchParams(window.location.search)
      const patch = typeof change === 'function' ? change(parseFilters(current)) : change

      const next = new URLSearchParams(current)
      const set = (key: string, value: string | undefined) =>
        value ? next.set(key, value) : next.delete(key)

      if ('scope' in patch) set('scope', patch.scope)
      if ('status' in patch) set('status', patch.status?.join(','))
      if ('priority' in patch) set('priority', patch.priority?.join(','))
      if ('tags' in patch) set('tags', patch.tags?.join(','))
      if ('q' in patch) set('q', patch.q?.trim())
      if ('limit' in patch)
        set('limit', patch.limit === DEFAULT_PAGE_SIZE ? undefined : String(patch.limit))

      set('cursor', patch.cursor ?? undefined)
      setSearchParams(next, { replace })
    },
    [setSearchParams],
  )

  const hasActiveFilters =
    filters.status.length > 0 ||
    filters.priority.length > 0 ||
    filters.tags.length > 0 ||
    filters.q !== ''

  const clearFilters = useCallback(
    () => update({ status: [], priority: [], tags: [], q: '' }),
    [update],
  )

  const apiParams: TaskListParams = useMemo(() => ({ ...filters }), [filters])

  return { filters, apiParams, update, clearFilters, hasActiveFilters }
}
