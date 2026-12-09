import crypto from "node:crypto";
import { Router } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { Prisma } from "../generated/prisma/client.js";

export const authRouter = Router();

const REFRESH_TOKEN_DAYS = 7;

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(128),
});

authRouter.post("/register", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }
  const { email, password } = parsed.data;

  const passwordHash = await argon2.hash(password);

  try {
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true, createdAt: true },
    });
    res.status(201).json(user);
  } catch (err) {
    // P2002 = vi phạm @unique (email đã tồn tại)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(409).json({ error: "Email đã được đăng ký" });
      return;
    }
    throw err;
  }
});

authRouter.post("/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });

  if (!user || !(await argon2.verify(user.passwordHash, password))) {
    res.status(401).json({ error: "Email hoặc mật khẩu không đúng" });
    return;
  }

  res.json(await issueTokens(user.id));
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

authRouter.post("/refresh", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(parsed.data.refreshToken) },
  });

  if (!stored || stored.expiresAt < new Date()) {
    res.status(401).json({ error: "Refresh token không hợp lệ" });
    return;
  }

  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.status(401).json({ error: "Refresh token không hợp lệ" });
    return;
  }

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });
  res.json(await issueTokens(stored.userId));
});

authRouter.get("/me", requireAuth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    select: { id: true, email: true, createdAt: true },
  });
  res.json(user);
});

authRouter.post("/logout", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: z.prettifyError(parsed.error) });
    return;
  }

  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(parsed.data.refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  res.status(204).end();
});

async function issueTokens(userId: number) {
  const accessToken = jwt.sign({ sub: String(userId) }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  });

  const refreshToken = crypto.randomBytes(32).toString("base64url");
  await prisma.refreshToken.create({
    data: {
      tokenHash: sha256(refreshToken),
      userId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  return { accessToken, refreshToken, tokenType: "Bearer", expiresIn: config.JWT_EXPIRES_IN };
}

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
