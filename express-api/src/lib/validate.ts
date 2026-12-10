import { z } from "zod";
import { HttpError } from "./http-error.js";

export function parseQuery<T extends z.ZodType>(schema: T, query: unknown): z.output<T> {
  const result = schema.safeParse(query);
  if (!result.success) throw new HttpError(400, z.prettifyError(result.error));
  return result.data;
}
