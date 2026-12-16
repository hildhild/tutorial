import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";

const { request, registerAndLogin, openEvents } = setupTestServer();

test("GET /events không có token → 401", async () => {
  assert.equal((await request("GET", "/events")).status, 401);
});

test("tạo khoản chi → nhận sự kiện expense.created qua SSE", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const events = await openEvents(token);
  assert.equal(events.status, 200);
  assert.match(events.headers.get("content-type")!, /text\/event-stream/);

  const created = await request("POST", "/expenses", {
    token,
    body: { amount: 50000, category: "an uong", date: "2026-12-16" },
  });

  const text = await events.waitFor("event: expense.created");
  assert.match(text, new RegExp(`"id":${created.body.id}`));
});

test("không nhận sự kiện của người khác", async () => {
  const a = await registerAndLogin("an@mail.com");
  const b = await registerAndLogin("binh@mail.com");
  const eventsB = await openEvents(b.accessToken);

  const body = { amount: 10000, category: "test", date: "2026-12-16" };
  const ofA = await request("POST", "/expenses", { token: a.accessToken, body });
  const ofB = await request("POST", "/expenses", { token: b.accessToken, body });

  const text = await eventsB.waitFor(`"id":${ofB.body.id}`);
  assert.doesNotMatch(text, new RegExp(`"id":${ofA.body.id},`));
});
