import { api } from './client'
import type { Task, TaskPage, TaskPriority, TaskScope, TaskStatus } from './types'

export interface TaskListParams {
  scope?: TaskScope
  status?: TaskStatus[]
  priority?: TaskPriority[]
  tags?: string[]
  q?: string
  cursor?: string
  limit?: number
}

const list = (values?: string[]) => (values?.length ? values.join(',') : undefined)

export async function listTasks(params: TaskListParams): Promise<TaskPage> {
  const { data } = await api.get<TaskPage>('/tasks', {
    params: {
      scope: params.scope,
      status: list(params.status),
      priority: list(params.priority),
      tags: list(params.tags),
      q: params.q || undefined,
      cursor: params.cursor,
      limit: params.limit,
    },
  })
  return data
}

export interface TaskInput {
  title: string
  status?: TaskStatus
  priority?: TaskPriority
  tags?: string[]
  dueDate?: string | null
}

export async function createTask(input: TaskInput): Promise<Task> {
  const { data } = await api.post<Task>('/tasks', input)
  return data
}

export async function updateTask(id: string, input: Partial<TaskInput>): Promise<Task> {
  const { data } = await api.patch<Task>(`/tasks/${id}`, input)
  return data
}

export async function deleteTask(id: string): Promise<void> {
  await api.delete(`/tasks/${id}`)
}

export async function bulkUpdateTasks(
  ids: string[],
  set: { status?: TaskStatus; priority?: TaskPriority },
): Promise<{ matched: number; modified: number }> {
  const { data } = await api.patch<{ matched: number; modified: number }>('/tasks/bulk', {
    ids,
    set,
  })
  return data
}
