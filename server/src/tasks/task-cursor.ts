import { BadRequestException } from '@nestjs/common';
import { FilterQuery, Types } from 'mongoose';
import { Task } from './schemas/task.schema';

/**
 * Keyset ("cursor") pagination on (updatedAt desc, _id desc).
 *
 * A cursor names the boundary row of the page the client is looking at,
 * plus a direction:
 *   'n' (next) -> rows strictly AFTER that row in sort order
 *   'p' (prev) -> rows strictly BEFORE it (we query in reverse, then flip)
 *
 * _id breaks ties when two tasks share the same updatedAt, so no row is
 * ever skipped or shown twice. Unlike skip/offset, the query cost doesn't
 * grow with the page number: it's an index seek.
 *
 * The cursor is base64url JSON: opaque to the client, readable when debugging.
 */
export type CursorDirection = 'n' | 'p';

export interface Cursor {
  updatedAt: Date;
  id: Types.ObjectId;
  direction: CursorDirection;
}

export function encodeCursor(
  row: { updatedAt: Date; _id: Types.ObjectId },
  direction: CursorDirection,
): string {
  const json = JSON.stringify({
    u: row.updatedAt.toISOString(),
    id: row._id.toString(),
    d: direction,
  });
  return Buffer.from(json).toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  try {
    const { u, id, d } = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    ) as { u: string; id: string; d: string };
    const updatedAt = new Date(u);
    if (
      Number.isNaN(updatedAt.getTime()) ||
      !Types.ObjectId.isValid(id) ||
      (d !== 'n' && d !== 'p')
    ) {
      throw new Error('bad cursor');
    }
    return { updatedAt, id: new Types.ObjectId(id), direction: d };
  } catch {
    throw new BadRequestException('Invalid cursor');
  }
}

/** Mongo condition for "rows after/before the cursor row". */
export function cursorFilter(cursor: Cursor): FilterQuery<Task> {
  const op = cursor.direction === 'n' ? '$lt' : '$gt';
  return {
    $or: [
      { updatedAt: { [op]: cursor.updatedAt } },
      { updatedAt: cursor.updatedAt, _id: { [op]: cursor.id } },
    ],
  };
}
