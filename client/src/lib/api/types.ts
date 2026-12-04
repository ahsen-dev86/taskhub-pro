export type Role = 'user' | 'manager' | 'admin'
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high'
export type TaskScope = 'mine' | 'org' | 'all'

export interface User {
  id: string
  email: string
  orgId: string
  roles: Role[]
  createdAt: string
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export interface LoginResponse extends TokenPair {
  user: User
}

export interface Task {
  id: string
  orgId: string
  owner: { id: string; email: string | null }
  title: string
  status: TaskStatus
  priority: TaskPriority
  tags: string[]
  dueDate: string | null
  isOverdue: boolean
  createdAt: string
  updatedAt: string
}

export interface TaskPage {
  items: Task[]
  scope: TaskScope
  nextCursor: string | null
  prevCursor: string | null
}

/** The server's single error shape (see AllExceptionsFilter). */
export interface ApiErrorBody {
  statusCode: number
  error: string
  message: string
  details?: string[]
  path: string
  timestamp: string
}
