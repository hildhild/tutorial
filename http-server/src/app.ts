import { createServer, type IncomingMessage, type Server } from "node:http";
import { Router, HttpError } from "./router.js";
import { readJson, sendJson, sendNoContent } from "./http-utils.js";
import { pool } from "./db.js";

// Một dòng trong bảng expenses (xem schema.sql)
interface Expense {
  id: number;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
}

// ---------- Validate: không tin dữ liệu client ----------

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "id phải là số nguyên dương");
  return id;
}

function validateAmount(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
    throw new HttpError(422, "amount phải là số dương");
  }
  return v;
}

function validateCategory(v: unknown): string {
  if (v === undefined) return "other";
  if (typeof v !== "string" || v.trim() === "") throw new HttpError(422, "category phải là chuỗi không rỗng");
  return v.trim();
}

// Ngày hôm nay theo giờ Việt Nam ("sv-SE" cho ra đúng dạng YYYY-MM-DD).
// Không dùng toISOString() vì nó lấy giờ UTC: từ 0h–7h sáng ở VN sẽ ra ngày hôm qua.
function todayVN(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
}

function validateDate(v: unknown): string {
  if (v === undefined) return todayVN();
  // Đổi ngược ngày ra chuỗi để so: "2026-02-30" sẽ thành "2026-03-02" → không khớp → bị từ chối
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

function intParam(q: URLSearchParams, name: string, def: number, max = Infinity): number {
  const raw = q.get(name);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > max) throw new HttpError(400, `${name} không hợp lệ`);
  return n;
}

// ---------- Routes (URL là danh từ số nhiều, hành động là method) ----------

const SORTABLE = ["id", "amount", "date"] as const;
type SortKey = (typeof SORTABLE)[number];

/** Tạo một server mới (chưa listen). Dữ liệu nằm trong PostgreSQL, kết nối qua pool trong db.ts. */
export function createApp({ log = true } = {}): Server {
  const router = new Router()
    // GET /expenses?month=2026-11&category=food&sort=-amount&limit=20&offset=0
    .get("/expenses", async ({ res, query }) => {
      // Tạm thời: lấy hết rồi lọc/sắp xếp bằng JavaScript như cũ.
      // Bước 2.5: chuyển phần lọc/sắp xếp/phân trang này xuống SQL (WHERE, ORDER BY, LIMIT/OFFSET).
      const { rows } = await pool.query<Expense>("select * from expenses order by id");
      let list = rows;

      const month = query.get("month");
      if (month !== null) {
        if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, "month phải có dạng YYYY-MM");
        list = list.filter((e) => e.date.startsWith(month));
      }

      const category = query.get("category");
      if (category !== null) list = list.filter((e) => e.category === category);

      const sort = query.get("sort") ?? "id"; // "-amount" = giảm dần
      const desc = sort.startsWith("-");
      const key = (desc ? sort.slice(1) : sort) as SortKey;
      if (!SORTABLE.includes(key)) throw new HttpError(400, `sort chỉ nhận: ${SORTABLE.join(", ")}`);
      list.sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * (desc ? -1 : 1));

      const limit = intParam(query, "limit", 20, 100);
      const offset = intParam(query, "offset", 0);

      sendJson(res, 200, {
        total: list.length,
        limit,
        offset,
        items: list.slice(offset, offset + limit),
      });
    })

    .post("/expenses", async ({ req, res }) => {
      const body = await readObject(req);
      // Validate hết trước, dữ liệu sai thì không gửi xuống database
      const amount = validateAmount(body.amount);
      const category = validateCategory(body.category);
      const date = validateDate(body.date);

      // $1, $2, $3 là chỗ trống; pg gửi giá trị riêng, KHÔNG nối vào chuỗi SQL → chống SQL injection.
      // "returning *" = trả lại dòng vừa thêm (kèm id do database cấp).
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

    // PUT thay toàn bộ tài nguyên: client phải gửi đủ các trường bắt buộc
    .put("/expenses/:id", async ({ req, res, params }) => {
      const id = parseId(params.id);
      const body = await readObject(req);
      // Validate hết rồi mới update: một trường sai thì dữ liệu cũ không bị đổi
      const amount = validateAmount(body.amount);
      const category = validateCategory(body.category);
      const date = validateDate(body.date);

      const { rows } = await pool.query<Expense>(
        "update expenses set amount = $1, category = $2, date = $3 where id = $4 returning *",
        [amount, category, date, id],
      );
      // Không có dòng nào được update → id không tồn tại
      if (rows.length === 0) throw new HttpError(404, "Không tìm thấy");
      sendJson(res, 200, rows[0]);
    })

    .delete("/expenses/:id", async ({ res, params }) => {
      const id = parseId(params.id);
      // rowCount = số dòng bị xoá
      const { rowCount } = await pool.query("delete from expenses where id = $1", [id]);
      if (rowCount === 0) throw new HttpError(404, "Không tìm thấy");
      sendNoContent(res);
    });

  // Server: xử lý lỗi tập trung + log mỗi request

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
      // Lỗi biết trước → 4xx; lỗi bất ngờ → 500, ghi log, không lộ stack trace ra ngoài
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
      } else {
        console.error(err);
        sendJson(res, 500, { error: "Lỗi hệ thống" });
      }
    }
  });
}
