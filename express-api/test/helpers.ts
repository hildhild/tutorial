import { after, afterEach, beforeEach } from "node:test";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { redis } from "../src/lib/redis.js";
import { closeEvents } from "../src/lib/events.js";
import { emailQueue, exportQueue, summaryQueue } from "../src/lib/queue.js";

type Options = { body?: unknown; token?: string };

export function setupTestServer() {
  let server: Server;
  let base = "";

  beforeEach(async () => {
    await prisma.$executeRaw`truncate users, expenses, refresh_tokens restart identity cascade`;
    await redis.flushdb();
    server = createApp().listen(0);
    await once(server, "listening");
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await closeEvents();
    server.close();
    await once(server, "close");
  });

  after(async () => {
    await prisma.$disconnect();
    await redis.quit();
    await emailQueue.close();
    await exportQueue.close();
    await summaryQueue.close();
  });

  async function request(method: string, path: string, { body, token }: Options = {}) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async function registerAndLogin(email: string, password = "matkhau123") {
    await request("POST", "/auth/register", { body: { email, password } });
    const res = await request("POST", "/auth/login", { body: { email, password } });
    return res.body as { accessToken: string; refreshToken: string };
  }

  async function openEvents(token: string) {
    const res = await fetch(base + "/events", { headers: { Authorization: `Bearer ${token}` } });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";

    async function waitFor(part: string) {
      while (!text.includes(part)) {
        const { value, done } = await reader.read();
        if (done) throw new Error(`Stream đóng trước khi thấy "${part}"`);
        text += value;
      }
      return text;
    }

    await waitFor(": connected");
    return { status: res.status, headers: res.headers, waitFor };
  }

  return { request, registerAndLogin, openEvents };
}
