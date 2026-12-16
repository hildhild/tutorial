import type { Request, Response } from "express";
import { HttpError } from "../../lib/http-error.js";
import { parseQuery } from "../../lib/validate.js";
import { expensesService } from "./expenses.service.js";
import {
  expenseSchema,
  idSchema,
  listQuerySchema,
  receiptConfirmSchema,
  receiptUploadSchema,
} from "./expenses.schema.js";

function parseId(raw: string) {
  const id = idSchema.safeParse(raw);
  if (!id.success) throw new HttpError(404, "Không tìm thấy khoản chi");
  return id.data;
}

export const expensesController = {
  async create(req: Request, res: Response) {
    const input = expenseSchema.parse(req.body);
    res.status(201).json(await expensesService.create(res.locals.userId, input));
  },

  async list(req: Request, res: Response) {
    const query = parseQuery(listQuerySchema, req.query);
    res.json(await expensesService.list(res.locals.userId, query));
  },

  async get(req: Request<{ id: string }>, res: Response) {
    res.json(await expensesService.get(res.locals.userId, parseId(req.params.id)));
  },

  async update(req: Request<{ id: string }>, res: Response) {
    const id = parseId(req.params.id);
    const input = expenseSchema.parse(req.body);
    res.json(await expensesService.update(res.locals.userId, id, input));
  },

  async remove(req: Request<{ id: string }>, res: Response) {
    await expensesService.remove(res.locals.userId, parseId(req.params.id));
    res.status(204).end();
  },

  async receiptUploadUrl(req: Request<{ id: string }>, res: Response) {
    const id = parseId(req.params.id);
    const input = receiptUploadSchema.parse(req.body);
    res.json(await expensesService.receiptUploadUrl(res.locals.userId, id, input));
  },

  async confirmReceipt(req: Request<{ id: string }>, res: Response) {
    const id = parseId(req.params.id);
    const { key } = receiptConfirmSchema.parse(req.body);
    res.json(await expensesService.confirmReceipt(res.locals.userId, id, key));
  },

  async receiptUrl(req: Request<{ id: string }>, res: Response) {
    res.json(await expensesService.receiptUrl(res.locals.userId, parseId(req.params.id)));
  },
};
