import { HttpError } from "../../lib/http-error.js";
import { clearReportCache } from "../../lib/report-cache.js";
import { expensesRepository } from "./expenses.repository.js";
import type { ExpenseInput, ListQuery } from "./expenses.schema.js";

type ExpenseRow = { id: number; amount: bigint; category: string; date: Date };

function toJson(e: ExpenseRow) {
  return {
    id: e.id,
    amount: Number(e.amount),
    category: e.category,
    date: e.date.toISOString().slice(0, 10),
  };
}

const yearOf = (date: Date) => date.getUTCFullYear();

function toData({ amount, category, date }: ExpenseInput) {
  return { amount, category, date: new Date(`${date}T00:00:00Z`) };
}

async function getOwned(userId: number, id: number) {
  const expense = await expensesRepository.findOwned(id, userId);
  if (!expense) throw new HttpError(404, "Không tìm thấy khoản chi");
  return expense;
}

export const expensesService = {
  async create(userId: number, input: ExpenseInput) {
    const expense = await expensesRepository.create({ ...toData(input), userId });
    await clearReportCache(userId, yearOf(expense.date));
    return toJson(expense);
  },

  async list(userId: number, { page, limit, month, category, sort }: ListQuery) {
    let date;
    if (month) {
      const start = new Date(`${month}-01T00:00:00Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      date = { gte: start, lt: end };
    }

    const desc = sort.startsWith("-");
    const key = (desc ? sort.slice(1) : sort) as "id" | "amount" | "date";

    const [expenses, total] = await expensesRepository.findManyAndCount(
      { userId, category, date },
      [{ [key]: desc ? "desc" : "asc" }, { id: "asc" }],
      (page - 1) * limit,
      limit,
    );

    return {
      data: expenses.map(toJson),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  async get(userId: number, id: number) {
    return toJson(await getOwned(userId, id));
  },

  async update(userId: number, id: number, input: ExpenseInput) {
    const old = await getOwned(userId, id);
    const expense = await expensesRepository.update(id, toData(input));
    await clearReportCache(userId, yearOf(old.date), yearOf(expense.date));
    return toJson(expense);
  },

  async remove(userId: number, id: number) {
    const old = await getOwned(userId, id);
    await expensesRepository.delete(id);
    await clearReportCache(userId, yearOf(old.date));
  },
};
