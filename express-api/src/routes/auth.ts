import { Router } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";

export const authRouter = Router();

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

  const accessToken = jwt.sign({ sub: String(user.id) }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  });
  res.json({ accessToken, tokenType: "Bearer", expiresIn: config.JWT_EXPIRES_IN });
});
