import crypto from "node:crypto";
import { Router } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { emailQueue } from "../lib/queue.js";
import { HttpError } from "../lib/http-error.js";
import { requireAuth } from "../middleware/auth.js";
import { loginLimiter, registerLimiter, tokenLimiter } from "../middleware/rate-limit.js";
import { Prisma } from "../generated/prisma/client.js";

export const authRouter = Router();

const REFRESH_TOKEN_DAYS = 7;

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(128),
});

authRouter.post("/register", registerLimiter, async (req, res) => {
  const { email, password } = credentialsSchema.parse(req.body);
  const passwordHash = await argon2.hash(password);

  try {
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true, createdAt: true },
    });
    await emailQueue.add("welcome", { userId: user.id }, { jobId: `welcome-${user.id}` });
    res.status(201).json(user);
  } catch (err) {
    // P2002 = vi phạm @unique (email đã tồn tại)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "Email đã được đăng ký");
    }
    throw err;
  }
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = credentialsSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });

  if (!user || !(await argon2.verify(user.passwordHash, password))) {
    throw new HttpError(401, "Email hoặc mật khẩu không đúng");
  }

  res.json(await issueTokens(user.id));
});

const refreshSchema = z.object({ refreshToken: z.string().min(1) });

authRouter.post("/refresh", tokenLimiter, async (req, res) => {
  const { refreshToken } = refreshSchema.parse(req.body);

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
  });

  if (!stored || stored.expiresAt < new Date()) {
    throw new HttpError(401, "Refresh token không hợp lệ");
  }

  const { count } = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  if (count === 0) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new HttpError(401, "Refresh token không hợp lệ");
  }

  res.json(await issueTokens(stored.userId));
});

authRouter.get("/me", requireAuth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    select: { id: true, email: true, createdAt: true },
  });
  if (!user) throw new HttpError(401, "Tài khoản không còn tồn tại");
  res.json(user);
});

authRouter.post("/logout", tokenLimiter, async (req, res) => {
  const { refreshToken } = refreshSchema.parse(req.body);

  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  res.status(204).end();
});

async function issueTokens(userId: number) {
  const accessToken = jwt.sign({ sub: String(userId) }, config.JWT_SECRET, {
    algorithm: "HS256",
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
