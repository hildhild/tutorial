import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";

const { request, registerAndLogin } = setupTestServer();

async function createExpense(token: string) {
  const res = await request("POST", "/expenses", { token, body: { amount: 35000 } });
  return res.body.id as number;
}

test("xin URL upload: trả key đúng thư mục của user và khoản chi", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const id = await createExpense(token);

  const res = await request("POST", `/expenses/${id}/receipt/upload-url`, {
    token,
    body: { contentType: "image/png", size: 1000 },
  });
  assert.equal(res.status, 200);
  assert.match(res.body.key, new RegExp(`^receipts/1/${id}/[0-9a-f-]+\\.png$`));
  assert.match(res.body.uploadUrl, /X-Amz-Signature=/);
});

test("xin URL upload: sai loại file hoặc quá 5MB → 422", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const id = await createExpense(token);
  const ask = (body: object) => request("POST", `/expenses/${id}/receipt/upload-url`, { token, body });

  assert.equal((await ask({ contentType: "application/pdf", size: 1000 })).status, 422);
  assert.equal((await ask({ contentType: "image/png", size: 6 * 1024 * 1024 })).status, 422);
});

test("hóa đơn của khoản chi người khác → 404", async () => {
  const a = await registerAndLogin("an@mail.com");
  const b = await registerAndLogin("binh@mail.com");
  const id = await createExpense(a.accessToken);

  const res = await request("POST", `/expenses/${id}/receipt/upload-url`, {
    token: b.accessToken,
    body: { contentType: "image/png", size: 1000 },
  });
  assert.equal(res.status, 404);
  assert.equal((await request("GET", `/expenses/${id}/receipt`, { token: b.accessToken })).status, 404);
});

test("xác nhận bằng key của thư mục khác → 422; chưa có hóa đơn → 404", async () => {
  const { accessToken: token } = await registerAndLogin("an@mail.com");
  const id = await createExpense(token);

  const res = await request("PUT", `/expenses/${id}/receipt`, {
    token,
    body: { key: "receipts/2/99/anh-nguoi-khac.png" },
  });
  assert.equal(res.status, 422);
  assert.equal((await request("GET", `/expenses/${id}/receipt`, { token })).status, 404);
});
