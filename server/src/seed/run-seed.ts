import { INestApplicationContext } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { RefreshToken } from '../auth/schemas/refresh-token.schema';
import { TaskStatus } from '../common/enums';
import { Task } from '../tasks/schemas/task.schema';
import { User } from '../users/schemas/user.schema';
import { SEED_PASSWORD, SEED_USERS, buildSeedTasks } from './seed-data';

export interface SeedSummary {
  users: number;
  tasks: number;
  orgA: number;
  orgB: number;
  overdue: number;
}

/**
 * Wipes this app's collections and inserts the deterministic seed data.
 * Used by `npm run seed` and by the e2e tests.
 */
export async function seedDatabase(
  app: INestApplicationContext,
): Promise<SeedSummary> {
  const userModel = app.get<Model<User>>(getModelToken(User.name));
  const taskModel = app.get<Model<Task>>(getModelToken(Task.name));
  const tokenModel = app.get<Model<RefreshToken>>(
    getModelToken(RefreshToken.name),
  );

  // Idempotent: wipe only this app's collections, then insert fresh data.
  await Promise.all([
    userModel.deleteMany({}),
    taskModel.deleteMany({}),
    tokenModel.deleteMany({}),
  ]);

  // Make sure every index declared on the schemas exists (and nothing else).
  await Promise.all([
    userModel.syncIndexes(),
    taskModel.syncIndexes(),
    tokenModel.syncIndexes(),
  ]);

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const users = await userModel.insertMany(
    SEED_USERS.map((u) => ({ ...u, roles: [...u.roles], passwordHash })),
  );
  const byEmail = new Map<string, (typeof users)[number]>(
    users.map((u) => [u.email, u]),
  );

  // Tasks go through the model for validation, but are inserted with the
  // raw driver so our hand-picked createdAt/updatedAt are kept (Mongoose
  // timestamps would overwrite them with "now").
  const now = new Date();
  const docs = buildSeedTasks(now).map(({ ownerEmail, ...t }) => {
    const owner = byEmail.get(ownerEmail)!;
    const doc = new taskModel({
      ...t,
      ownerId: owner._id,
      orgId: owner.orgId,
    });
    const err = doc.validateSync();
    if (err) throw err;
    return {
      ...doc.toObject(),
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  });
  await taskModel.collection.insertMany(docs);

  return {
    users: users.length,
    tasks: docs.length,
    orgA: docs.filter((d) => d.orgId === 'orgA').length,
    orgB: docs.filter((d) => d.orgId === 'orgB').length,
    overdue: docs.filter(
      (d) => d.dueDate && d.dueDate < now && d.status !== TaskStatus.Done,
    ).length,
  };
}
