import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { ValidationPipe } from './common/validation.pipe.js';

export function setupApp(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe());
  app.enableCors({ origin: config.get('CORS_ORIGIN', { infer: true }) });
}
