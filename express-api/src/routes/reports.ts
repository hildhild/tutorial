import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { todayVN } from "../lib/date.js";
import { parseQuery } from "../lib/validate.js";
import { cachedReport } from "../lib/report-cache.js";

export const reportsRouter = Router();

const monthlyQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).default(() => Number(todayVN().slice(0, 4))),
});

reportsRouter.get("/monthly", async (req, res) => {
  const { year } = parseQuery(monthlyQuerySchema, req.query);
  const userId = res.locals.userId;

  const report = await cachedReport(userId, year, async () => {
    const start = `${year}-01-01`;
    const rows = await prisma.$queryRaw<{ month: string; count: bigint; total: bigint }[]>`
      select to_char(date, 'YYYY-MM') as month,
             count(*) as count,
             sum(amount)::bigint as total
      from expenses
      where user_id = ${userId}
        and date >= ${start}::date and date < ${start}::date + interval '1 year'
      group by month
      order by month`;

    return {
      year,
      months: rows.map((r) => ({ month: r.month, count: Number(r.count), total: Number(r.total) })),
    };
  });

  res.json(report);
});
