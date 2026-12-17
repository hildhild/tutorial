import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { todayVN } from '../common/date.js';
import { ReportsService } from './reports.service.js';

const monthlyQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).default(() => Number(todayVN().slice(0, 4))),
});

@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('monthly')
  monthly(@CurrentUser() userId: number, @Query({ schema: monthlyQuerySchema }) query: { year: number }) {
    return this.reports.monthly(userId, query.year);
  }
}
