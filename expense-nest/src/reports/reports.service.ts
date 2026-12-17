import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async monthly(userId: number, year: number) {
    const start = `${year}-01-01`;
    const rows = await this.prisma.$queryRaw<{ month: string; count: bigint; total: bigint }[]>`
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
  }
}
