import { Injectable, NotFoundException } from '@nestjs/common';
import type { Expense } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ExpenseInput, ListQuery } from './expenses.schema.js';

function toJson(e: Expense) {
  return {
    id: e.id,
    amount: Number(e.amount),
    category: e.category,
    date: e.date.toISOString().slice(0, 10),
    hasReceipt: e.receiptKey !== null,
  };
}

function toData({ amount, category, date }: ExpenseInput) {
  return { amount, category, date: new Date(`${date}T00:00:00Z`) };
}

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, input: ExpenseInput) {
    const expense = await this.prisma.expense.create({ data: { ...toData(input), userId } });
    return toJson(expense);
  }

  async list(userId: number, { page, limit, month, category, sort }: ListQuery) {
    let date;
    if (month) {
      const start = new Date(`${month}-01T00:00:00Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      date = { gte: start, lt: end };
    }

    const desc = sort.startsWith('-');
    const key = (desc ? sort.slice(1) : sort) as 'id' | 'amount' | 'date';
    const where = { userId, category, date };

    const [expenses, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        orderBy: [{ [key]: desc ? 'desc' : 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data: expenses.map(toJson),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async get(userId: number, id: number) {
    return toJson(await this.getOwned(userId, id));
  }

  async update(userId: number, id: number, input: ExpenseInput) {
    await this.getOwned(userId, id);
    return toJson(await this.prisma.expense.update({ where: { id }, data: toData(input) }));
  }

  async remove(userId: number, id: number) {
    await this.getOwned(userId, id);
    await this.prisma.expense.delete({ where: { id } });
  }

  private async getOwned(userId: number, id: number) {
    const expense = await this.prisma.expense.findFirst({ where: { id, userId } });
    if (!expense) throw new NotFoundException('Không tìm thấy khoản chi');
    return expense;
  }
}
