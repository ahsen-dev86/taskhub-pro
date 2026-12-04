import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage, getStatus } from '@/lib/api/errors'
import {
  bulkUpdateTasks,
  createTask,
  deleteTask,
  updateTask,
  type TaskInput,
} from '@/lib/api/tasks'
import type { TaskPriority, TaskStatus } from '@/lib/api/types'
import { tasksKey } from './useTasks'

/**
 * After any change we invalidate every cached task list instead of patching
 * the cache by hand: an edit changes updatedAt, which moves the task to the
 * top of the sort order and can shift it to another page, so refetching is
 * the only way to show the true order.
 */
function useInvalidateTasks() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: tasksKey })
}

/** 404 on update/delete means it's gone or out of reach (the API hides which). */
function writeErrorMessage(error: unknown) {
  return getStatus(error) === 404
    ? 'That task no longer exists, or you no longer have access to it.'
    : getErrorMessage(error)
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks()
  return useMutation({
    mutationFn: (input: TaskInput) => createTask(input),
    onSuccess: (task) => {
      toast.success(`Created "${task.title}"`)
      return invalidate()
    },
    // Create errors are shown inside the form, so no toast here.
  })
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<TaskInput> }) =>
      updateTask(id, input),
    onSuccess: (task) => {
      toast.success(`Saved "${task.title}"`)
      return invalidate()
    },
    onError: (error) => {
      // The task may have been deleted by someone else: refresh the list.
      if (getStatus(error) === 404) void invalidate()
    },
  })
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks()
  return useMutation({
    mutationFn: (task: { id: string; title: string }) => deleteTask(task.id),
    onSuccess: (_, task) => {
      toast.success(`Deleted "${task.title}"`)
      return invalidate()
    },
    onError: (error) => {
      toast.error(writeErrorMessage(error))
      void invalidate()
    },
  })
}

export type BulkSet = { status?: TaskStatus; priority?: TaskPriority }

export function useBulkUpdate() {
  const invalidate = useInvalidateTasks()
  return useMutation({
    mutationFn: ({ ids, set }: { ids: string[]; set: BulkSet }) => bulkUpdateTasks(ids, set),
    onSuccess: ({ matched, modified }) => {
      const unchanged = matched - modified
      toast.success(
        `Updated ${modified} ${modified === 1 ? 'task' : 'tasks'}` +
          (unchanged > 0 ? ` (${unchanged} already had that value)` : ''),
      )
      return invalidate()
    },
    onError: (error) => {
      // Bulk is all-or-nothing: a 403 means nothing was changed.
      toast.error(
        getStatus(error) === 403
          ? "Some of the selected tasks are outside your access, so nothing was changed."
          : getErrorMessage(error),
      )
      void invalidate()
    },
  })
}

export { writeErrorMessage }
