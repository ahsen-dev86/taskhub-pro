import { ForbiddenException } from '@nestjs/common';
import { FilterQuery, Types } from 'mongoose';
import { AuthUser } from '../auth/auth.types';
import { Role } from '../common/enums';
import { Task } from './schemas/task.schema';

export enum TaskScope {
  Mine = 'mine',
  Org = 'org',
  All = 'all',
}

/**
 * RBAC lives here, in one place:
 *   user    -> own tasks
 *   manager -> every task in their org
 *   admin   -> every task in every org
 *
 * The filters below are merged into every Mongo query (reads, updates,
 * deletes, bulk), so a task outside your reach is simply never matched.
 */

const ALLOWED_SCOPES: Record<Role, TaskScope[]> = {
  [Role.User]: [TaskScope.Mine],
  [Role.Manager]: [TaskScope.Mine, TaskScope.Org],
  [Role.Admin]: [TaskScope.Mine, TaskScope.Org, TaskScope.All],
};

const RANK: Record<Role, number> = {
  [Role.User]: 0,
  [Role.Manager]: 1,
  [Role.Admin]: 2,
};

/** Roles is an array; the most powerful one decides. */
export function highestRole(user: AuthUser): Role {
  return user.roles.reduce(
    (best, role) => (RANK[role] > RANK[best] ? role : best),
    Role.User,
  );
}

export function allowedScopes(user: AuthUser): TaskScope[] {
  return ALLOWED_SCOPES[highestRole(user)];
}

/** The widest view a role has; used when the client sends no scope. */
export function defaultScope(user: AuthUser): TaskScope {
  const scopes = allowedScopes(user);
  return scopes[scopes.length - 1];
}

/** Read filter for a requested scope. Asking for more than your role allows is a 403. */
export function buildScopeFilter(
  user: AuthUser,
  scope: TaskScope,
): FilterQuery<Task> {
  if (!allowedScopes(user).includes(scope)) {
    throw new ForbiddenException(
      `Your role can't use scope "${scope}". Allowed: ${allowedScopes(user).join(', ')}`,
    );
  }
  switch (scope) {
    case TaskScope.Mine:
      return { ownerId: new Types.ObjectId(user.id) };
    case TaskScope.Org:
      return { orgId: user.orgId };
    case TaskScope.All:
      return {};
  }
}

/** Write filter: the widest scope the role has. */
export function buildWriteFilter(user: AuthUser): FilterQuery<Task> {
  return buildScopeFilter(user, defaultScope(user));
}
