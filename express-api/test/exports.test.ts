import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";

const { request, registerAndLogin } = setupTestServer();

test("POST /exports → 202 kèm id, GET thấy trạng thái pending", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");

  const created = await request("POST", "/exports", { token, body: { year: 2026 } });
  assert.equal(created.status, 202);
  assert.equal(created.body.status, "pending");

  const res = await request("GET", `/exports/${created.body.id}`, { token });
  assert.equal(res.status, 200);
  assert.equal(res.body.year, 2026);
  assert.equal(res.body.status, "pending");
});

test("không xem được export của người khác, id sai → 404", async () => {
  const a = await registerAndLogin("an@mail.com");
  const b = await registerAndLogin("binh@mail.com");

  const created = await request("POST", "/exports", { token: a.accessToken, body: { year: 2026 } });
  assert.equal((await request("GET", `/exports/${created.body.id}`, { token: b.accessToken })).status, 404);
  assert.equal((await request("GET", "/exports/khong-phai-uuid", { token: a.accessToken })).status, 404);
});

test("year sai → 422", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  assert.equal((await request("POST", "/exports", { token, body: { year: "abc" } })).status, 422);
});
