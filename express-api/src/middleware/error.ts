import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";
import { HttpError } from "../lib/http-error.js";

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, "Không tìm thấy đường dẫn"));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof z.ZodError) {
    res.status(422).json({ error: z.prettifyError(err) });
    return;
  }
  if (err.type === "entity.parse.failed") {
    res.status(400).json({ error: "Body không phải JSON hợp lệ" });
    return;
  }
  if (err.type === "entity.too.large") {
    res.status(413).json({ error: "Body quá lớn" });
    return;
  }

  req.log.error({ err }, "Lỗi không mong đợi");
  res.status(500).json({ error: "Lỗi máy chủ" });
};
