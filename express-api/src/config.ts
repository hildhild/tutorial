import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Biến môi trường không hợp lệ (xem .env.example):");
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const config = parsed.data;
