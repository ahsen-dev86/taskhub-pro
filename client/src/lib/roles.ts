import type { Role, TaskScope, User } from './api/types'

const RANK: Record<Role, number> = { user: 0, manager: 1, admin: 2 }

export function highestRole(user: User): Role {
  return user.roles.reduce<Role>(
    (best, role) => (RANK[role] > RANK[best] ? role : best),
    'user',
  )
}

/** Mirrors the server's rules (server/src/tasks/task-scope.ts). */
export function allowedScopes(user: User): TaskScope[] {
  switch (highestRole(user)) {
    case 'admin':
      return ['mine', 'org', 'all']
    case 'manager':
      return ['mine', 'org']
    default:
      return ['mine']
  }
}
