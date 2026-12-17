import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: '../express-api/prisma/schema.prisma',
  migrations: { path: '../express-api/prisma/migrations' },
  datasource: { url: env('DATABASE_URL') },
});
