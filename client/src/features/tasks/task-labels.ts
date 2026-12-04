import type { TaskPriority, TaskScope, TaskStatus } from '@/lib/api/types'

export const STATUSES: TaskStatus[] = ['todo', 'in_progress', 'done']
export const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low']
export const SCOPES: TaskScope[] = ['mine', 'org', 'all']
export const PAGE_SIZES = [10, 20, 50] as const
export const DEFAULT_PAGE_SIZE = 20

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const SCOPE_LABEL: Record<TaskScope, string> = {
  mine: 'My tasks',
  org: 'Org tasks',
  all: 'All tasks',
}
