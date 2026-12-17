import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ExpensesService } from './expenses.service.js';
import {
  expenseSchema,
  idSchema,
  listQuerySchema,
  type ExpenseInput,
  type ListQuery,
} from './expenses.schema.js';

@Controller('expenses')
@UseGuards(AuthGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  list(@CurrentUser() userId: number, @Query({ schema: listQuerySchema }) query: ListQuery) {
    return this.expenses.list(userId, query);
  }

  @Post()
  create(@CurrentUser() userId: number, @Body({ schema: expenseSchema }) input: ExpenseInput) {
    return this.expenses.create(userId, input);
  }

  @Get(':id')
  get(@CurrentUser() userId: number, @Param('id', { schema: idSchema }) id: number) {
    return this.expenses.get(userId, id);
  }

  @Put(':id')
  update(
    @CurrentUser() userId: number,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: expenseSchema }) input: ExpenseInput,
  ) {
    return this.expenses.update(userId, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() userId: number, @Param('id', { schema: idSchema }) id: number) {
    return this.expenses.remove(userId, id);
  }
}
