import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";

const { request } = setupTestServer();

test("GET /health: database và Redis đều ok", async () => {
  const res = await request("GET", "/health");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok", db: "ok", redis: "ok" });
});

test("GET /health/live luôn trả ok", async () => {
  const res = await request("GET", "/health/live");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok" });
});
