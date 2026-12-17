import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

type Options = { body?: unknown; token?: string };

export let prisma: PrismaService;

export function setupTestServer() {
  let app: INestApplication;
  let base = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApp(app);
    await app.listen(0);
    base = `http://localhost:${app.getHttpServer().address().port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.$executeRaw`truncate users, expenses, refresh_tokens restart identity cascade`;
  });

  afterAll(async () => {
    await app.close();
  });

  async function request(method: string, path: string, { body, token }: Options = {}) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async function registerAndLogin(email: string, password = 'matkhau123') {
    await request('POST', '/auth/register', { body: { email, password } });
    const res = await request('POST', '/auth/login', { body: { email, password } });
    return res.body as { accessToken: string; refreshToken: string };
  }

  return { request, registerAndLogin };
}
