import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import {
  RefreshToken,
  RefreshTokenSchema,
} from '../auth/schemas/refresh-token.schema';
import { DatabaseModule } from '../database/database.module';
import { TasksModule } from '../tasks/tasks.module';
import { UsersModule } from '../users/users.module';
import { seedDatabase } from './run-seed';
import { SEED_PASSWORD } from './seed-data';

/** Only the database and models: no HTTP server, guards or controllers. */
@Module({
  imports: [
    DatabaseModule,
    UsersModule,
    TasksModule,
    MongooseModule.forFeature([
      { name: RefreshToken.name, schema: RefreshTokenSchema },
    ]),
  ],
})
class SeedModule {}

async function main() {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const s = await seedDatabase(app);
    logger.log(`Users: ${s.users} (password for all: ${SEED_PASSWORD})`);
    logger.log(
      `Tasks: ${s.tasks} (orgA ${s.orgA}, orgB ${s.orgB}, overdue ${s.overdue})`,
    );
    logger.log('Seed complete');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  new Logger('Seed').error(err instanceof Error ? err.message : err);
  process.exit(1);
});
