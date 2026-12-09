import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

export const expensesRouter = Router();

function todayVN() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
}

const expenseSchema = z.object({
  amount: z.number().int().positive().max(1_000_000_000_000),
  category: z.string().trim().min(1).max(50).default("other"),
  date: z.iso.date().default(todayVN),
});

type ExpenseRow = { id: number; amount: bigint; category: string; date: Date };

function toJson(e: ExpenseRow) {
  return {
    id: e.id,
    amount: Number(e.amount),
    category: e.category,
    date: e.date.toISOString().slice(0, 10),
  };
}

expensesRouter.post("/", async (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }
  const { amount, category, date } = parsed.data;

  const expense = await prisma.expense.create({
    data: {
      amount,
      category,
      date: new Date(`${date}T00:00:00Z`),
      userId: res.locals.userId,
    },
  });
  res.status(201).json(toJson(expense));
});

expensesRouter.get("/", async (_req, res) => {
  const expenses = await prisma.expense.findMany({
    where: { userId: res.locals.userId },
    orderBy: { id: "asc" },
  });
  res.json(expenses.map(toJson));
});

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

async function findOwned(rawId: string, userId: number) {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return null;
  return prisma.expense.findFirst({ where: { id: id.data, userId } });
}

expensesRouter.get("/:id", async (req, res) => {
  const expense = await findOwned(req.params.id, res.locals.userId);
  if (!expense) {
    res.status(404).json({ error: "Không tìm thấy khoản chi" });
    return;
  }
  res.json(toJson(expense));
});

expensesRouter.put("/:id", async (req, res) => {
  const expense = await findOwned(req.params.id, res.locals.userId);
  if (!expense) {
    res.status(404).json({ error: "Không tìm thấy khoản chi" });
    return;
  }

  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }
  const { amount, category, date } = parsed.data;

  const updated = await prisma.expense.update({
    where: { id: expense.id },
    data: { amount, category, date: new Date(`${date}T00:00:00Z`) },
  });
  res.json(toJson(updated));
});

expensesRouter.delete("/:id", async (req, res) => {
  const expense = await findOwned(req.params.id, res.locals.userId);
  if (!expense) {
    res.status(404).json({ error: "Không tìm thấy khoản chi" });
    return;
  }

  await prisma.expense.delete({ where: { id: expense.id } });
  res.status(204).end();
});
