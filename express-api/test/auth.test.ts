import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTestServer } from "./helpers.js";
import { prisma } from "../src/lib/prisma.js";

const { request, registerAndLogin } = setupTestServer();

test("register → 201, email được chuẩn hóa, không trả passwordHash", async () => {
  const res = await request("POST", "/auth/register", {
    body: { email: "  An@Mail.COM ", password: "matkhau123" },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.email, "an@mail.com");
  assert.equal(res.body.passwordHash, undefined);
});

test("register email trùng → 409", async () => {
  await request("POST", "/auth/register", { body: { email: "an@mail.com", password: "matkhau123" } });
  const res = await request("POST", "/auth/register", {
    body: { email: "AN@mail.com", password: "khac12345" },
  });
  assert.equal(res.status, 409);
});

test("register dữ liệu sai → 422", async () => {
  const res = await request("POST", "/auth/register", { body: { email: "abc", password: "123" } });
  assert.equal(res.status, 422);
});

test("login sai mật khẩu và email không tồn tại → cùng 401, cùng thông báo", async () => {
  await registerAndLogin("an@mail.com");
  const wrongPass = await request("POST", "/auth/login", {
    body: { email: "an@mail.com", password: "saimatkhau" },
  });
  const noUser = await request("POST", "/auth/login", {
    body: { email: "khongco@mail.com", password: "matkhau123" },
  });
  assert.equal(wrongPass.status, 401);
  assert.equal(noUser.status, 401);
  assert.equal(wrongPass.body.error, noUser.body.error);
});

test("/auth/me: thiếu token → 401, token sai → 401, token đúng → 200", async () => {
  const { accessToken } = await registerAndLogin("an@mail.com");

  assert.equal((await request("GET", "/auth/me")).status, 401);
  assert.equal((await request("GET", "/auth/me", { token: accessToken + "x" })).status, 401);

  const res = await request("GET", "/auth/me", { token: accessToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.email, "an@mail.com");
});

test("/auth/me: user đã bị xóa nhưng token còn hạn → 401", async () => {
  const { accessToken } = await registerAndLogin("an@mail.com");
  await prisma.user.delete({ where: { email: "an@mail.com" } });

  const res = await request("GET", "/auth/me", { token: accessToken });
  assert.equal(res.status, 401);
});

test("token dùng thuật toán khác HS256 (alg: none) → 401", async () => {
  await registerAndLogin("an@mail.com");
  const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const forged = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: "1" })}.`;

  assert.equal((await request("GET", "/auth/me", { token: forged })).status, 401);
});

test("refresh: cấp cặp token mới, token cũ không dùng lại được", async () => {
  const { refreshToken: rt1 } = await registerAndLogin("an@mail.com");

  const first = await request("POST", "/auth/refresh", { body: { refreshToken: rt1 } });
  assert.equal(first.status, 200);
  assert.ok(first.body.accessToken);
  assert.notEqual(first.body.refreshToken, rt1);

  const reuse = await request("POST", "/auth/refresh", { body: { refreshToken: rt1 } });
  assert.equal(reuse.status, 401);
});

test("dùng lại token cũ → thu hồi luôn token mới (reuse detection)", async () => {
  const { refreshToken: rt1 } = await registerAndLogin("an@mail.com");
  const { body } = await request("POST", "/auth/refresh", { body: { refreshToken: rt1 } });
  const rt2 = body.refreshToken;

  await request("POST", "/auth/refresh", { body: { refreshToken: rt1 } });

  const res = await request("POST", "/auth/refresh", { body: { refreshToken: rt2 } });
  assert.equal(res.status, 401);
});

test("hai request refresh cùng lúc bằng một token → chỉ một request thành công", async () => {
  const { refreshToken } = await registerAndLogin("an@mail.com");

  const results = await Promise.all([
    request("POST", "/auth/refresh", { body: { refreshToken } }),
    request("POST", "/auth/refresh", { body: { refreshToken } }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
});

test("logout → 204, sau đó refresh bằng token đó → 401", async () => {
  const { refreshToken } = await registerAndLogin("an@mail.com");

  assert.equal((await request("POST", "/auth/logout", { body: { refreshToken } })).status, 204);
  assert.equal((await request("POST", "/auth/refresh", { body: { refreshToken } })).status, 401);
});
