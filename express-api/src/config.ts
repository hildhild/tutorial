import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url().default("redis://localhost:6379"),
  SMTP_URL: z.url().default("smtp://localhost:1025"),
  MAIL_FROM: z.string().default("Expense API <no-reply@expense.local>"),
  S3_ENDPOINT: z.url().default("http://localhost:9000"),
  S3_PUBLIC_ENDPOINT: z.url().default("http://localhost:9000"),
  S3_BUCKET: z.string().default("expense-api"),
  S3_ACCESS_KEY: z.string().default("devaccess"),
  S3_SECRET_KEY: z.string().default("devsecret123"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.coerce.number().int().positive().default(900), // giây
  CORS_ORIGIN: z.url().default("http://localhost:5173"),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_DISABLED: z.stringbool().default(false),
  REPORT_CACHE_TTL: z.coerce.number().int().min(0).default(300), // giây, 0 = tắt cache
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Biến môi trường không hợp lệ (xem .env.example):");
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const config = parsed.data;
