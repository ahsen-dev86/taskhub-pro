import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Interactive API docs at /docs (OpenAPI JSON at /docs-json). */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('TaskHub Pro API')
    .setDescription(
      'Multi-tenant task management. Log in with POST /auth/login ' +
        '(e.g. manager@orga.com / Password1!), then click "Authorize" ' +
        'and paste the accessToken.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}
