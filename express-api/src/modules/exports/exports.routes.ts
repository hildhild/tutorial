import { Router, type Request } from "express";
import { z } from "zod";
import { HttpError } from "../../lib/http-error.js";
import { exportsService } from "./exports.service.js";

export const exportsRouter = Router();

const createSchema = z.object({
  year: z.number().int().min(1900).max(2100),
});

exportsRouter.post("/", async (req, res) => {
  const { year } = createSchema.parse(req.body);
  const result = await exportsService.create(res.locals.userId, year);
  res.status(202).location(`/exports/${result.id}`).json(result);
});

exportsRouter.get("/:id", async (req: Request<{ id: string }>, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new HttpError(404, "Không tìm thấy yêu cầu xuất file");
  res.json(await exportsService.get(res.locals.userId, id.data));
});
