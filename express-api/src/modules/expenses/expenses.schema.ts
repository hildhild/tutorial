import { z } from "zod";
import { todayVN } from "../../lib/date.js";

export const expenseSchema = z.object({
  amount: z.number().int().positive().max(1_000_000_000_000),
  category: z.string().trim().min(1).max(50).default("other"),
  date: z.iso.date().default(todayVN),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "month phải có dạng YYYY-MM").optional(),
  category: z.string().trim().min(1).optional(),
  sort: z.enum(["id", "-id", "amount", "-amount", "date", "-date"]).default("id"),
});

export const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

export type ExpenseInput = z.output<typeof expenseSchema>;
export type ListQuery = z.output<typeof listQuerySchema>;
