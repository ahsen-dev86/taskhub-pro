import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

export interface TestContext {
  app: INestApplication;
  http: () => ReturnType<typeof request>;
  /** Restore the seed data (for tests that change it). */
  reseed: () => Promise<void>;
  close: () => Promise<void>;
}

/**
 * Boots the real AppModule against a throwaway in-memory MongoDB,
 * seeded with the same data as `npm run seed`.
 */
export async function createTestApp(): Promise<TestContext> {
  const mongo = await MongoMemoryServer.create();

  // Must be set BEFORE AppModule is imported: ConfigModule.forRoot() reads
  // the environment when the module file is evaluated. Real env vars win
  // over .env, so the Atlas URI in .env is never used by the tests.
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: mongo.getUri('taskhub-test'),
    JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
    JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '7d',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const { AppModule } = await import('../../src/app.module');
  const { configureApp } = await import('../../src/app.setup');
  const { seedDatabase } = await import('../../src/seed/run-seed');

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  await seedDatabase(app);

  return {
    app,
    http: () => request(app.getHttpServer()),
    reseed: async () => {
      await seedDatabase(app);
    },
    close: async () => {
      await app.close();
      // On Windows the temp dir can still be locked; not worth failing over.
      await mongo.stop().catch(() => undefined);
    },
  };
}

export const PASSWORD = 'Password1!';

export async function login(ctx: TestContext, email: string) {
  const res = await ctx
    .http()
    .post('/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return res.body as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string; orgId: string; roles: string[] };
  };
}
