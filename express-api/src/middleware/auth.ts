import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";

declare global {
  namespace Express {
    interface Locals {
      userId: number;
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Thiếu access token" });
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), config.JWT_SECRET) as jwt.JwtPayload;
    res.locals.userId = Number(payload.sub);
    next();
  } catch {
    res.status(401).json({ error: "Access token không hợp lệ hoặc đã hết hạn" });
  }
};
