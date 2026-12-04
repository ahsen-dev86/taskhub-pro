import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger';

/**
 * Global app configuration, shared by main.ts and the e2e tests so the
 * tests exercise exactly what runs in production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  // Behind a hosting proxy (Render, Railway...) the client IP is in
  // X-Forwarded-For. Trusting N hops lets rate limiting see real IPs.
  const trustProxy = config.get<number>('TRUST_PROXY', 0);
  if (trustProxy > 0) {
    (app as NestExpressApplication).set('trust proxy', trustProxy);
  }

  app.use(helmet());

  // Comma-separated allow-list, e.g. "http://localhost:5173,https://app.example.com"
  const origins = config
    .get<string>('CLIENT_ORIGIN', '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties without decorators
      forbidNonWhitelisted: true, // ...and reject requests that send them
      transform: true, // turn query strings into typed DTO instances
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  setupSwagger(app);
}
