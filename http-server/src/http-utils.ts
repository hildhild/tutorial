import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError } from "./router.js";

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

export function sendNoContent(res: ServerResponse): void {
  res.writeHead(204);
  res.end();
}

/** Đọc toàn bộ body dạng stream, giới hạn kích thước, rồi parse JSON. */
export async function readJson<T = unknown>(req: IncomingMessage): Promise<T> {
  const type = req.headers["content-type"] ?? "";
  if (!type.includes("application/json")) {
    throw new HttpError(415, "Content-Type phải là application/json");
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "Body quá lớn");
    chunks.push(chunk as Buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) throw new HttpError(400, "Body rỗng");
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new HttpError(400, "JSON không hợp lệ");
  }
}
