import { createServer, type IncomingMessage, type Server } from "node:http";
import { Router, HttpError } from "./router.js";
import { readJson, sendJson, sendNoContent } from "./http-utils.js";
import { pool } from "./db.js";

interface Expense {
  id: number;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
}

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "id phải là số nguyên dương");
  return id;
}

function validateAmount(v: unknown): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v <= 0 || v > 1_000_000_000_000) {
    throw new HttpError(422, "amount phải là số nguyên dương, tối đa 1.000 tỷ");
  }
  return v;
}

function validateCategory(v: unknown): string {
  if (v === undefined) return "other";
  if (typeof v !== "string" || v.trim() === "") throw new HttpError(422, "category phải là chuỗi không rỗng");
  return v.trim();
}

// toISOString() dùng giờ UTC, 0h–7h sáng ở VN sẽ ra ngày hôm qua
function todayVN(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
}

function validateDate(v: unknown): string {
  if (v === undefined) return todayVN();
  // "2026-02-30" đổi ra Date thành "2026-03-02" → không khớp → từ chối
  const d = new Date(`${v}T00:00:00Z`);
  if (
    typeof v !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    Number.isNaN(d.getTime()) ||
    d.toISOString().slice(0, 10) !== v
  ) {
    throw new HttpError(422, "date phải là ngày hợp lệ dạng YYYY-MM-DD");
  }
  return v;
}

async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  const body = await readJson(req);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(422, "Body phải là một object JSON");
  }
  return body as Record<string, unknown>;
}

function intParam(q: URLSearchParams, name: string, def: number, min: number, max: number): number {
  const raw = q.get(name);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${name} phải là số nguyên từ ${min} đến ${max}`);
  }
  return n;
}

const SORTABLE = ["id", "amount", "date"] as const;
type SortKey = (typeof SORTABLE)[number];

export function createApp({ log = true } = {}): Server {
  const router = new Router()
    .get("/expenses", async ({ res, query }) => {

      const conditions: string[] = [];
      const values: unknown[] = [];

      const month = query.get("month");
      if (month !== null) {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "month phải có dạng YYYY-MM");
        values.push(`${month}-01`);
        const p = `$${values.length}`;
        // khoảng ngày thay vì to_char() để dùng được index trên cột date
        conditions.push(`date >= ${p}::date and date < ${p}::date + interval '1 month'`);
      }

      const category = query.get("category");
      if (category !== null) {
        values.push(category);
        conditions.push(`category = $${values.length}`);
      }

      const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

      const sort = query.get("sort") ?? "id"; // "-amount" = giảm dần
      // tên cột không truyền bằng $1 được → chỉ nhận cột trong SORTABLE
      const desc = sort.startsWith("-");
      const key = (desc ? sort.slice(1) : sort) as SortKey;
      if (!SORTABLE.includes(key)) throw new HttpError(400, `sort chỉ nhận: ${SORTABLE.join(", ")}`);
      // thêm id để thứ tự cố định khi phân trang
      const orderBy = `order by ${key} ${desc ? "desc" : "asc"}, id`;

      const limit = intParam(query, "limit", 20, 1, 100);
      const offset = intParam(query, "offset", 0, 0, 1_000_000);

      const count = await pool.query<{ total: number }>(
        `select count(*) as total from expenses ${where}`,
        values,
      );
      const { rows } = await pool.query<Expense>(
        `select * from expenses ${where} ${orderBy} limit $${values.length + 1} offset $${values.length + 2}`,
        [...values, limit, offset],
      );

      sendJson(res, 200, {
        total: count.rows[0].total,
        limit,
        offset,
        items: rows,
      });
    })

    .post("/expenses", async ({ req, res }) => {
      const body = await readObject(req);
      const amount = validateAmount(body.amount);
      const category = validateCategory(body.category);
      const date = validateDate(body.date);

      const { rows } = await pool.query<Expense>(
        "insert into expenses (amount, category, date) values ($1, $2, $3) returning *",
        [amount, category, date],
      );
      const item = rows[0];
      res.setHeader("Location", `/expenses/${item.id}`);
      sendJson(res, 201, item);
    })

    .get("/expenses/:id", async ({ res, params }) => {
      const id = parseId(params.id);
      const { rows } = await pool.query<Expense>("select * from expenses where id = $1", [id]);
      if (rows.length === 0) throw new HttpError(404, "Không tìm thấy");
      sendJson(res, 200, rows[0]);
    })

    .put("/expenses/:id", async ({ req, res, params }) => {
      const id = parseId(params.id);
      const body = await readObject(req);
      const amount = validateAmount(body.amount);
      const category = validateCategory(body.category);
      const date = validateDate(body.date);

      const { rows } = await pool.query<Expense>(
        "update expenses set amount = $1, category = $2, date = $3 where id = $4 returning *",
        [amount, category, date, id],
      );
      if (rows.length === 0) throw new HttpError(404, "Không tìm thấy");
      sendJson(res, 200, rows[0]);
    })

    .delete("/expenses/:id", async ({ res, params }) => {
      const id = parseId(params.id);
      const { rowCount } = await pool.query("delete from expenses where id = $1", [id]);
      if (rowCount === 0) throw new HttpError(404, "Không tìm thấy");
      sendNoContent(res);
    })

    // GET /reports/monthly?year=2026
    .get("/reports/monthly", async ({ res, query }) => {
      const year = query.get("year") ?? todayVN().slice(0, 4);
      if (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2100) {
        throw new HttpError(400, "year phải từ 1900 đến 2100");
      }

      // sum() trả về kiểu numeric → ép về bigint để nhận được number
      const { rows } = await pool.query(
        `select to_char(date, 'YYYY-MM') as month,
                count(*) as count,
                sum(amount)::bigint as total
         from expenses
         where date >= $1::date and date < $1::date + interval '1 year'
         group by month
         order by month`,
        [`${year}-01-01`],
      );
      sendJson(res, 200, { year: Number(year), months: rows });
    });

  return createServer(async (req, res) => {
    const started = Date.now();
    res.on("finish", () => {
      if (log) console.log(`${req.method} ${req.url} ${res.statusCode} ${Date.now() - started}ms`);
    });

    try {
      await router.handle(req, res);
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
      } else {
        console.error(err);
        sendJson(res, 500, { error: "Lỗi hệ thống" });
      }
    }
  });
}
