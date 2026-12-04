import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listTasks, type TaskListParams } from '@/lib/api/tasks'

export const tasksKey = ['tasks'] as const

export function useTasks(params: TaskListParams) {
  return useQuery({
    queryKey: [...tasksKey, params],
    queryFn: () => listTasks(params),
    // Keep showing the current page while the next one loads (no flash).
    placeholderData: keepPreviousData,
  })
}
