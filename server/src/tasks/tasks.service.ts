import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, SortOrder, Types } from 'mongoose';
import { AuthUser } from '../auth/auth.types';
import { TaskPriority, TaskStatus } from '../common/enums';
import { BulkUpdateDto } from './dto/bulk-update.dto';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { ListTasksQuery } from './dto/list-tasks.query';
import { Task } from './schemas/task.schema';
import { cursorFilter, decodeCursor, encodeCursor } from './task-cursor';
import {
  buildScopeFilter,
  buildWriteFilter,
  defaultScope,
  TaskScope,
} from './task-scope';

export interface TaskResponse {
  id: string;
  orgId: string;
  owner: { id: string; email: string | null };
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  dueDate: Date | null;
  isOverdue: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskPage {
  items: TaskResponse[];
  scope: TaskScope;
  nextCursor: string | null;
  prevCursor: string | null;
}

type LeanTask = Task & {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId | { _id: Types.ObjectId; email: string } | null;
};

@Injectable()
export class TasksService {
  constructor(@InjectModel(Task.name) private readonly tasks: Model<Task>) {}

  async list(user: AuthUser, query: ListTasksQuery): Promise<TaskPage> {
    const scope = query.scope ?? defaultScope(user);
    const conditions: FilterQuery<Task>[] = [buildScopeFilter(user, scope)];

    if (query.status?.length)
      conditions.push({ status: { $in: query.status } });
    if (query.priority?.length)
      conditions.push({ priority: { $in: query.priority } });
    if (query.tags?.length)
      conditions.push({
        tags: { $in: query.tags.map((t) => t.toLowerCase()) },
      });
    if (query.q) conditions.push({ $text: { $search: query.q } });

    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    if (cursor) conditions.push(cursorFilter(cursor));

    // Going backwards we read in ascending order, then flip the page.
    const backwards = cursor?.direction === 'p';
    const dir: SortOrder = backwards ? 1 : -1;

    const rows = await this.tasks
      .find({ $and: conditions })
      .sort({ updatedAt: dir, _id: dir })
      .limit(query.limit + 1) // one extra row tells us if there's another page
      .populate('ownerId', 'email')
      .lean<LeanTask[]>()
      .exec();

    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit);
    if (backwards) page.reverse();

    const first = page[0];
    const last = page[page.length - 1];

    let nextCursor: string | null;
    let prevCursor: string | null;
    if (backwards) {
      // We came from a later page, so there is always a "next".
      nextCursor = last ? encodeCursor(last, 'n') : null;
      prevCursor = hasMore && first ? encodeCursor(first, 'p') : null;
    } else {
      nextCursor = hasMore && last ? encodeCursor(last, 'n') : null;
      // Any page reached through a cursor has something before it.
      prevCursor = cursor && first ? encodeCursor(first, 'p') : null;
    }

    return {
      items: page.map((t) => this.toResponse(t)),
      scope,
      nextCursor,
      prevCursor,
    };
  }

  async create(user: AuthUser, dto: CreateTaskDto): Promise<TaskResponse> {
    const created = await this.tasks.create({
      ...dto,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      // Never from the body: tenant and owner come from the token.
      orgId: user.orgId,
      ownerId: new Types.ObjectId(user.id),
    });
    return this.findOneOrFail(user, created.id);
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateTaskDto,
  ): Promise<TaskResponse> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Nothing to update');
    }
    const set: Record<string, unknown> = { ...dto };
    if ('dueDate' in dto)
      set.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

    // The permission check IS the query: a task outside your reach doesn't match.
    const updated = await this.tasks
      .findOneAndUpdate(
        { _id: id, ...buildWriteFilter(user) },
        { $set: set },
        { new: true, runValidators: true },
      )
      .populate('ownerId', 'email')
      .lean<LeanTask>()
      .exec();

    if (!updated) throw new NotFoundException('Task not found');
    return this.toResponse(updated);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const { deletedCount } = await this.tasks.deleteOne({
      _id: id,
      ...buildWriteFilter(user),
    });
    if (deletedCount === 0) throw new NotFoundException('Task not found');
  }

  /**
   * All-or-nothing: if any id is missing or outside the caller's reach,
   * nothing is updated and the request is a 403.
   */
  async bulkUpdate(
    user: AuthUser,
    dto: BulkUpdateDto,
  ): Promise<{ matched: number; modified: number }> {
    const set: Record<string, unknown> = {};
    if (dto.set.status) set.status = dto.set.status;
    if (dto.set.priority) set.priority = dto.set.priority;
    if (Object.keys(set).length === 0) {
      throw new BadRequestException('set must contain status and/or priority');
    }

    const filter = { _id: { $in: dto.ids }, ...buildWriteFilter(user) };
    const allowed = await this.tasks.countDocuments(filter);
    if (allowed !== dto.ids.length) {
      throw new ForbiddenException(
        `${dto.ids.length - allowed} of ${dto.ids.length} tasks can't be updated by you; nothing was changed`,
      );
    }

    const result = await this.tasks.updateMany(filter, { $set: set });
    return { matched: result.matchedCount, modified: result.modifiedCount };
  }

  // --- helpers -------------------------------------------------------------

  private async findOneOrFail(
    user: AuthUser,
    id: string,
  ): Promise<TaskResponse> {
    const task = await this.tasks
      .findOne({ _id: id, ...buildWriteFilter(user) })
      .populate('ownerId', 'email')
      .lean<LeanTask>()
      .exec();
    if (!task) throw new NotFoundException('Task not found');
    return this.toResponse(task);
  }

  private toResponse(t: LeanTask): TaskResponse {
    const owner =
      t.ownerId && 'email' in t.ownerId
        ? { id: t.ownerId._id.toString(), email: t.ownerId.email }
        : { id: String(t.ownerId), email: null };
    return {
      id: t._id.toString(),
      orgId: t.orgId,
      owner,
      title: t.title,
      status: t.status,
      priority: t.priority,
      tags: t.tags,
      dueDate: t.dueDate,
      isOverdue:
        !!t.dueDate &&
        t.dueDate.getTime() < Date.now() &&
        t.status !== TaskStatus.Done,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  }
}
