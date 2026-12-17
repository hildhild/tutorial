import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import type { Env } from './config.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { ValidationPipe } from './common/validation.pipe.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.enableShutdownHooks();
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe());
  app.enableCors({ origin: config.get('CORS_ORIGIN', { infer: true }) });
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
