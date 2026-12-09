import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { todayVN } from "../lib/date.js";

export const reportsRouter = Router();

const monthlyQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).default(() => Number(todayVN().slice(0, 4))),
});

reportsRouter.get("/monthly", async (req, res) => {
  const parsed = monthlyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: z.prettifyError(parsed.error) });
    return;
  }
  const { year } = parsed.data;
  const start = `${year}-01-01`;

  const rows = await prisma.$queryRaw<{ month: string; count: bigint; total: bigint }[]>`
    select to_char(date, 'YYYY-MM') as month,
           count(*) as count,
           sum(amount)::bigint as total
    from expenses
    where user_id = ${res.locals.userId}
      and date >= ${start}::date and date < ${start}::date + interval '1 year'
    group by month
    order by month`;

  res.json({
    year,
    months: rows.map((r) => ({ month: r.month, count: Number(r.count), total: Number(r.total) })),
  });
});
