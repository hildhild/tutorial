import crypto from "node:crypto";
import { HttpError } from "../../lib/http-error.js";
import { deleteFile, downloadUrl, fileInfo, uploadUrl } from "../../lib/storage.js";
import { clearReportCache } from "../../lib/report-cache.js";
import { publishEvent } from "../../lib/events.js";
import { expensesRepository } from "./expenses.repository.js";
import {
  RECEIPT_MAX_BYTES,
  RECEIPT_TYPES,
  type ExpenseInput,
  type ListQuery,
  type ReceiptUpload,
} from "./expenses.schema.js";

type ExpenseRow = {
  id: number;
  amount: bigint;
  category: string;
  date: Date;
  receiptKey: string | null;
};

function toJson(e: ExpenseRow) {
  return {
    id: e.id,
    amount: Number(e.amount),
    category: e.category,
    date: e.date.toISOString().slice(0, 10),
    hasReceipt: e.receiptKey !== null,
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
    const json = toJson(expense);
    await publishEvent(userId, "expense.created", json);
    return json;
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
    if (old.receiptKey) await deleteFile(old.receiptKey);
  },

  async receiptUploadUrl(userId: number, id: number, { contentType, size }: ReceiptUpload) {
    await getOwned(userId, id);
    const key = `receipts/${userId}/${id}/${crypto.randomUUID()}.${RECEIPT_TYPES[contentType]}`;
    return { key, uploadUrl: await uploadUrl(key, contentType, size), expiresIn: 300 };
  },

  async receiptUrl(userId: number, id: number) {
    const expense = await getOwned(userId, id);
    if (!expense.receiptKey) throw new HttpError(404, "Khoản chi chưa có hóa đơn");
    return { url: await downloadUrl(expense.receiptKey), expiresIn: 300 };
  },

  async confirmReceipt(userId: number, id: number, key: string) {
    const expense = await getOwned(userId, id);
    if (!key.startsWith(`receipts/${userId}/${id}/`)) throw new HttpError(422, "key không hợp lệ");

    const info = await fileInfo(key);
    if (!info) throw new HttpError(422, "Chưa upload file lên storage");
    if (info.size > RECEIPT_MAX_BYTES || !(info.contentType in RECEIPT_TYPES)) {
      await deleteFile(key);
      throw new HttpError(422, "File không đúng loại hoặc quá 5MB");
    }

    const updated = await expensesRepository.update(id, { receiptKey: key });
    if (expense.receiptKey && expense.receiptKey !== key) await deleteFile(expense.receiptKey);
    return toJson(updated);
  },
};
