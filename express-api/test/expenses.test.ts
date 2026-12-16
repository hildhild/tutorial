import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";

const { request, registerAndLogin } = setupTestServer();

test("chưa đăng nhập → 401", async () => {
  assert.equal((await request("GET", "/expenses")).status, 401);
  assert.equal((await request("POST", "/expenses", { body: { amount: 1000 } })).status, 401);
});

test("POST → 201, điền category và date mặc định", async () => {
  const { accessToken } = await registerAndLogin("an@mail.com");
  const res = await request("POST", "/expenses", { token: accessToken, body: { amount: 20000 } });

  assert.equal(res.status, 201);
  assert.equal(res.body.amount, 20000);
  assert.equal(res.body.category, "other");
  assert.match(res.body.date, /^\d{4}-\d{2}-\d{2}$/);
});

test("POST dữ liệu sai → 422", async () => {
  const { accessToken } = await registerAndLogin("an@mail.com");
  for (const body of [{ amount: -1 }, { amount: 1.5 }, { amount: "100" }, { amount: 1, date: "2026-02-30" }]) {
    const res = await request("POST", "/expenses", { token: accessToken, body });
    assert.equal(res.status, 422, JSON.stringify(body));
  }
});

test("PUT và DELETE của chính mình", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const { body: created } = await request("POST", "/expenses", { token, body: { amount: 1000 } });

  const updated = await request("PUT", `/expenses/${created.id}`, {
    token,
    body: { amount: 5000, category: "food", date: "2026-12-01" },
  });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body, { id: created.id, amount: 5000, category: "food", date: "2026-12-01", hasReceipt: false });

  assert.equal((await request("DELETE", `/expenses/${created.id}`, { token })).status, 204);
  assert.equal((await request("GET", `/expenses/${created.id}`, { token })).status, 404);
});

test("A không xem, sửa, xóa được khoản chi của B", async () => {
  const a = await registerAndLogin("an@mail.com");
  const b = await registerAndLogin("binh@mail.com");
  const { body: expense } = await request("POST", "/expenses", { token: a.accessToken, body: { amount: 1000 } });
  const path = `/expenses/${expense.id}`;

  assert.equal((await request("GET", path, { token: b.accessToken })).status, 404);
  assert.equal((await request("PUT", path, { token: b.accessToken, body: { amount: 1 } })).status, 404);
  assert.equal((await request("DELETE", path, { token: b.accessToken })).status, 404);

  const list = await request("GET", "/expenses", { token: b.accessToken });
  assert.deepEqual(list.body.data, []);

  const stillThere = await request("GET", path, { token: a.accessToken });
  assert.equal(stillThere.body.amount, 1000);
});

test("id không hợp lệ → 404", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  for (const id of ["abc", "-1", "1.5", "99999999999"]) {
    assert.equal((await request("GET", `/expenses/${id}`, { token })).status, 404, id);
  }
});

test("phân trang, lọc theo tháng và category, sắp xếp", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const items = [
    { amount: 10000, category: "food", date: "2026-11-05" },
    { amount: 30000, category: "food", date: "2026-12-01" },
    { amount: 20000, category: "coffee", date: "2026-12-02" },
    { amount: 50000, category: "food", date: "2026-12-31" },
    { amount: 40000, category: "food", date: "2027-01-01" },
  ];
  for (const body of items) await request("POST", "/expenses", { token, body });

  const page2 = await request("GET", "/expenses?page=2&limit=2", { token });
  assert.deepEqual(page2.body.meta, { page: 2, limit: 2, total: 5, totalPages: 3 });
  assert.deepEqual(page2.body.data.map((e: { amount: number }) => e.amount), [20000, 50000]);

  const filtered = await request("GET", "/expenses?month=2026-12&category=food&sort=-amount", { token });
  assert.deepEqual(filtered.body.data.map((e: { amount: number }) => e.amount), [50000, 30000]);
  assert.equal(filtered.body.meta.total, 2);
});

test("query sai → 400", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  for (const q of ["limit=500", "page=0", "sort=abc", "month=2026-13"]) {
    assert.equal((await request("GET", `/expenses?${q}`, { token })).status, 400, q);
  }
});

test("báo cáo tháng chỉ tính khoản chi của người gọi", async () => {
  const a = await registerAndLogin("an@mail.com");
  const b = await registerAndLogin("binh@mail.com");
  const add = (token: string, amount: number, date: string) =>
    request("POST", "/expenses", { token, body: { amount, date } });

  await add(a.accessToken, 10000, "2026-11-03");
  await add(a.accessToken, 20000, "2026-11-20");
  await add(a.accessToken, 5000, "2026-12-01");
  await add(a.accessToken, 99000, "2025-12-31");
  await add(b.accessToken, 77000, "2026-11-10");

  const res = await request("GET", "/reports/monthly?year=2026", { token: a.accessToken });
  assert.deepEqual(res.body, {
    year: 2026,
    months: [
      { month: "2026-11", count: 2, total: 30000 },
      { month: "2026-12", count: 1, total: 5000 },
    ],
  });
});

test("báo cáo đúng ngay sau khi tạo, sửa (đổi năm), xóa dù đang có cache", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const report = async (year: number) =>
    (await request("GET", `/reports/monthly?year=${year}`, { token })).body.months;

  const created = await request("POST", "/expenses", {
    token,
    body: { amount: 10000, date: "2026-03-01" },
  });
  const id = created.body.id;
  assert.deepEqual(await report(2026), [{ month: "2026-03", count: 1, total: 10000 }]);
  assert.deepEqual(await report(2025), []);

  await request("POST", "/expenses", { token, body: { amount: 2000, date: "2026-03-05" } });
  assert.deepEqual(await report(2026), [{ month: "2026-03", count: 2, total: 12000 }]);

  await request("PUT", `/expenses/${id}`, {
    token,
    body: { amount: 50000, category: "food", date: "2025-12-31" },
  });
  assert.deepEqual(await report(2026), [{ month: "2026-03", count: 1, total: 2000 }]);
  assert.deepEqual(await report(2025), [{ month: "2025-12", count: 1, total: 50000 }]);

  await request("DELETE", `/expenses/${id}`, { token });
  assert.deepEqual(await report(2025), []);
});

test("đường dẫn không tồn tại → 404 JSON", async () => {
  const res = await request("GET", "/khongco");
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
});
