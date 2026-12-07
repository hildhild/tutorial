import type { IncomingMessage, ServerResponse } from "node:http";

export type Params = Record<string, string>;

export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  params: Params;
  query: URLSearchParams;
}

export type Handler = (ctx: Ctx) => Promise<void> | void;

interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

/** Lỗi có kèm HTTP status, để handler ném ra và server trả về đúng mã. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export class Router {
  private routes: Route[] = [];

  /** Đăng ký route, hỗ trợ tham số dạng "/expenses/:id". */
  add(method: string, path: string, handler: Handler): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({
      method: method.toUpperCase(),
      pattern: new RegExp(`^${source}/?$`),
      keys,
      handler,
    });
    return this;
  }

  get(path: string, h: Handler) { return this.add("GET", path, h); }
  post(path: string, h: Handler) { return this.add("POST", path, h); }
  put(path: string, h: Handler) { return this.add("PUT", path, h); }
  delete(path: string, h: Handler) { return this.add("DELETE", path, h); }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    let pathMatched = false;

    for (const route of this.routes) {
      const m = route.pattern.exec(url.pathname);
      if (!m) continue;
      pathMatched = true;
      if (route.method !== req.method) continue;

      const params: Params = {};
      route.keys.forEach((k, i) => {
        // URL mã hoá sai (vd "%E0%A4%A") làm decodeURIComponent ném lỗi → lỗi của client → 400
        try { params[k] = decodeURIComponent(m[i + 1]); }
        catch { throw new HttpError(400, "URL không hợp lệ"); }
      });
      await route.handler({ req, res, params, query: url.searchParams });
      return;
    }

    // Đúng path nhưng sai method → 405, không có path → 404
    throw pathMatched
      ? new HttpError(405, "Method không được hỗ trợ")
      : new HttpError(404, "Không có endpoint này");
  }
}
