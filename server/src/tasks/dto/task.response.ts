import { TaskPriority, TaskStatus } from '../../common/enums';
import { TaskScope } from '../task-scope';

export class TaskOwnerDto {
  id!: string;
  /** @example "user1@orga.com" */
  email!: string | null;
}

export class TaskResponseDto {
  id!: string;
  /** @example "orgA" */
  orgId!: string;
  owner!: TaskOwnerDto;
  /** @example "Fix login redirect loop on Safari" */
  title!: string;
  status!: TaskStatus;
  priority!: TaskPriority;
  /** @example ["frontend", "bug"] */
  tags!: string[];
  dueDate!: Date | null;
  /** dueDate is in the past and the task isn't done. */
  isOverdue!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}

export class TaskPageDto {
  items!: TaskResponseDto[];
  /** The scope that was applied (the role's widest one if none was sent). */
  scope!: TaskScope;
  /** Pass as ?cursor= for the next page; null on the last page. */
  nextCursor!: string | null;
  /** Pass as ?cursor= for the previous page; null on the first page. */
  prevCursor!: string | null;
}

export class BulkUpdateResultDto {
  /** @example 5 */
  matched!: number;
  /** Tasks whose values actually changed. @example 4 */
  modified!: number;
}
