import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Global app configuration, shared by main.ts and the e2e tests so the
 * tests exercise exactly what runs in production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  app.enableCors({ origin: config.get<string>('CLIENT_ORIGIN') });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties without decorators
      forbidNonWhitelisted: true, // ...and reject requests that send them
      transform: true, // turn query strings into typed DTO instances
    }),
  );
}
