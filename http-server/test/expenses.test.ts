import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "../src/app.js";
import { pool } from "../src/db.js";

// Test chạy trên database riêng expenses_test (xem .env.test), không đụng dữ liệu thật.
let server: Server;
let base: string;

// Chạy 1 lần trước tất cả test: tạo bảng nếu chưa có
before(async () => {
  await pool.query(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
});

// Chạy 1 lần sau tất cả test: đóng kết nối database, nếu không tiến trình test sẽ treo
after(async () => {
  await pool.end();
});

// Mỗi test: xoá sạch bảng (và đếm id lại từ 1), tạo server mới, listen ở cổng ngẫu nhiên (port 0)
beforeEach(async () => {
  await pool.query("truncate expenses restart identity");
  server = createApp({ log: false });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

// Helper gửi JSON cho gọn
function send(method: string, path: string, body?: unknown) {
  return fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

// ---------- Luồng cơ bản ----------

test("POST tạo expense → 201, có id và header Location", async () => {
  const res = await send("POST", "/expenses", { amount: 50000, category: "food", date: "2026-11-02" });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("location"), "/expenses/1");
  assert.deepEqual(await res.json(), { id: 1, amount: 50000, category: "food", date: "2026-11-02" });
});

test("GET /expenses/:id trả đúng expense vừa tạo", async () => {
  await send("POST", "/expenses", { amount: 1000 });
  const res = await fetch(`${base}/expenses/1`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).amount, 1000);
});

test("DELETE → 204, sau đó GET → 404", async () => {
  await send("POST", "/expenses", { amount: 1000 });
  assert.equal((await send("DELETE", "/expenses/1")).status, 204);
  assert.equal((await fetch(`${base}/expenses/1`)).status, 404);
});

test("GET /expenses lọc theo tháng và sắp xếp giảm dần", async () => {
  await send("POST", "/expenses", { amount: 100, date: "2026-11-01" });
  await send("POST", "/expenses", { amount: 300, date: "2026-11-05" });
  await send("POST", "/expenses", { amount: 200, date: "2026-10-20" });

  const data = await (await fetch(`${base}/expenses?month=2026-11&sort=-amount`)).json();
  assert.equal(data.total, 2);
  assert.deepEqual(data.items.map((e: { amount: number }) => e.amount), [300, 100]);
});

// ---------- Validate & lỗi ----------

test("amount âm → 422", async () => {
  const res = await send("POST", "/expenses", { amount: -5 });
  assert.equal(res.status, 422);
});

test("JSON hỏng → 400", async () => {
  const res = await fetch(`${base}/expenses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad",
  });
  assert.equal(res.status, 400);
});

test("endpoint không tồn tại → 404, sai method → 405", async () => {
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  assert.equal((await send("PATCH", "/expenses")).status, 405);
});

// ---------- 4 lỗi từ code review: giữ test để chúng không quay lại ----------

test("[lỗi 1] PUT validate thất bại thì dữ liệu cũ không bị đổi", async () => {
  await send("POST", "/expenses", { amount: 50000, category: "food", date: "2026-11-02" });

  const res = await send("PUT", "/expenses/1", { amount: 999, category: 123 });
  assert.equal(res.status, 422);

  const item = await (await fetch(`${base}/expenses/1`)).json();
  assert.equal(item.amount, 50000); // không bị đổi thành 999
});

test("[lỗi 1b] POST thất bại không làm mất id", async () => {
  await send("POST", "/expenses", { amount: -1 }); // bị từ chối
  const item = await (await send("POST", "/expenses", { amount: 1000 })).json();
  assert.equal(item.id, 1);
});

test("[lỗi 2] URL mã hoá sai → 400 thay vì 500", async () => {
  const res = await fetch(`${base}/expenses/%E0%A4%A`);
  assert.equal(res.status, 400);
});

test("[lỗi 3] ngày không tồn tại bị từ chối, ngày nhuận hợp lệ vẫn nhận", async () => {
  assert.equal((await send("POST", "/expenses", { amount: 1000, date: "2026-02-30" })).status, 422);
  assert.equal((await send("POST", "/expenses", { amount: 1000, date: "2028-02-29" })).status, 201);
});

test("[lỗi 4] ngày mặc định theo giờ Việt Nam", async (t) => {
  // Giả lập đồng hồ: 19h UTC ngày 7/12 = 2h sáng ngày 8/12 ở Việt Nam
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-07T19:00:00Z") });
  const item = await (await send("POST", "/expenses", { amount: 1000 })).json();
  assert.equal(item.date, "2026-12-08");
});
